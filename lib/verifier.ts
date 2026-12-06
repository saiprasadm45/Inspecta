import { lookup } from "node:dns/promises";
import {
  BROWSER_ACCEPT_HEADER,
  BROWSER_USER_AGENT,
  FETCH_TIMEOUT_MS,
  MAX_FETCH_CONCURRENCY,
  MAX_HTML_INSPECT_BYTES,
  MAX_REDIRECT_HOPS,
  VERDICT_REASONS,
} from "@/lib/constants";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { inspectHtmlContent } from "@/lib/htmlInspector";
import { isPrivateOrReservedIp, validateFetchTargetUrl } from "@/lib/ssrf";
import type { CheckResult } from "@/lib/types";
import {
  isTransientNetworkError,
  resolveHttpStatusVerdict,
  resolveNetworkErrorVerdict,
  type BodyInspector,
} from "@/lib/verdictMachine";

export type DnsLookupFn = (
  hostname: string,
) => Promise<Array<{ address: string; family: number }>>;

export type VerifierDeps = {
  fetchFn?: typeof fetch;
  dnsLookupFn?: DnsLookupFn;
  timeoutMs?: number;
  inspectBody?: BodyInspector;
  nowFn?: () => number;
};

async function defaultDnsLookup(hostname: string) {
  return lookup(hostname, { all: true });
}

async function readBoundedBody(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) {
        break;
      }
      const remaining = maxBytes - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(slice);
      total += slice.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
}

function buildCheckResult(
  link: ExtractedLink,
  latencyMs: number,
  verdict: CheckResult["verdict"],
  reason: string,
  extra?: Partial<CheckResult>,
): CheckResult {
  return {
    id: link.id,
    url: link.url,
    rawUrl: link.rawUrl,
    host: link.host,
    linkType: link.linkType,
    verdict,
    reason,
    latencyMs: Math.max(0, Math.round(latencyMs)),
    extractedFrom: link.extractedFrom,
    needsConfirmation: link.needsConfirmation,
    anchorText: link.anchorText,
    contextText: link.contextText,
    ...extra,
  };
}

async function fetchWithTransientRetry(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<Response> {
  const init: RequestInit = {
    method: "GET",
    redirect: "manual",
    headers: {
      "User-Agent": BROWSER_USER_AGENT,
      Accept: BROWSER_ACCEPT_HEADER,
    },
    signal: AbortSignal.timeout(timeoutMs),
  };

  try {
    return await fetchFn(url, init);
  } catch (error) {
    if (!isTransientNetworkError(error)) {
      throw error;
    }
    // Retry once on transient network errors only (PRD FR-15).
    return await fetchFn(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  }
}

async function verifyDnsSafe(
  hostname: string,
  dnsLookupFn: DnsLookupFn,
): Promise<{ ok: true } | { ok: false; verdict: CheckResult["verdict"]; reason: string }> {
  try {
    const addresses = await dnsLookupFn(hostname);
    if (addresses.some((entry) => isPrivateOrReservedIp(entry.address))) {
      return { ok: false, verdict: "UNVERIFIED", reason: VERDICT_REASONS.SSRF_BLOCKED };
    }
    return { ok: true };
  } catch (error) {
    const decision = resolveNetworkErrorVerdict(error);
    return { ok: false, verdict: decision.verdict, reason: decision.reason };
  }
}

export async function verifyUrl(
  link: ExtractedLink,
  deps: VerifierDeps = {},
): Promise<CheckResult> {
  const now = deps.nowFn ?? (() => Date.now());
  const startedAt = now();
  const fetchFn = deps.fetchFn ?? fetch;
  const dnsLookupFn = deps.dnsLookupFn ?? defaultDnsLookup;
  const timeoutMs = deps.timeoutMs ?? FETCH_TIMEOUT_MS;

  if (link.linkType === "EMAIL" || link.url.toLowerCase().startsWith("mailto:")) {
    return buildCheckResult(link, 0, "UNVERIFIED", VERDICT_REASONS.INVALID_URL);
  }

  const initialValidation = validateFetchTargetUrl(link.url);
  if (!initialValidation.ok) {
    return buildCheckResult(
      link,
      now() - startedAt,
      "UNVERIFIED",
      VERDICT_REASONS[initialValidation.reason],
    );
  }

  let currentUrl = initialValidation.url.toString();
  const visited = new Set<string>([currentUrl]);

  try {
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      const currentHostname = new URL(currentUrl).hostname;
      const dnsCheck = await verifyDnsSafe(currentHostname, dnsLookupFn);
      if (!dnsCheck.ok) {
        return buildCheckResult(link, now() - startedAt, dnsCheck.verdict, dnsCheck.reason);
      }

      const response = await fetchWithTransientRetry(currentUrl, fetchFn, timeoutMs);
      const status = response.status;

      if (status >= 300 && status < 400) {
        await response.body?.cancel().catch(() => {});
        const location = response.headers.get("location");
        if (!location) {
          return buildCheckResult(
            link,
            now() - startedAt,
            "UNVERIFIED",
            VERDICT_REASONS.AMBIGUOUS_STATUS,
            { httpStatus: status },
          );
        }

        if (hop >= MAX_REDIRECT_HOPS) {
          return buildCheckResult(
            link,
            now() - startedAt,
            "UNVERIFIED",
            VERDICT_REASONS.REDIRECT_LIMIT,
            { httpStatus: status },
          );
        }

        let resolvedNext: string;
        try {
          resolvedNext = new URL(location, currentUrl).toString();
        } catch {
          return buildCheckResult(
            link,
            now() - startedAt,
            "UNVERIFIED",
            VERDICT_REASONS.INVALID_REDIRECT_TARGET,
          );
        }

        const nextValidation = validateFetchTargetUrl(resolvedNext);
        if (!nextValidation.ok) {
          return buildCheckResult(
            link,
            now() - startedAt,
            "UNVERIFIED",
            VERDICT_REASONS[nextValidation.reason],
          );
        }

        const nextUrl = nextValidation.url.toString();
        if (visited.has(nextUrl)) {
          return buildCheckResult(
            link,
            now() - startedAt,
            "UNVERIFIED",
            VERDICT_REASONS.REDIRECT_LOOP,
            { httpStatus: status },
          );
        }

        visited.add(nextUrl);
        currentUrl = nextUrl;
        continue;
      }

      const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
      const shouldInspectBody =
        contentType === "" ||
        contentType.includes("text/html") ||
        contentType.includes("application/xhtml") ||
        status === 403 ||
        status === 429;

      const bodySnippet = shouldInspectBody
        ? await readBoundedBody(response, MAX_HTML_INSPECT_BYTES)
        : "";
      if (!shouldInspectBody) {
        await response.body?.cancel().catch(() => {});
      }

      const decision = resolveHttpStatusVerdict({
        status,
        headers: response.headers,
        bodySnippet,
        inspectBody:
          deps.inspectBody ?? ((html) => inspectHtmlContent(html, link.linkType)),
      });

      return buildCheckResult(link, now() - startedAt, decision.verdict, decision.reason, {
        httpStatus: status >= 100 && status <= 999 ? status : undefined,
        finalUrl: currentUrl !== link.url ? currentUrl : undefined,
        htmlSnippet:
          status >= 200 && status < 300 && contentType.includes("text/html") && bodySnippet
            ? bodySnippet.slice(0, 2000)
            : undefined,
      });
    }

    return buildCheckResult(
      link,
      now() - startedAt,
      "UNVERIFIED",
      VERDICT_REASONS.REDIRECT_LIMIT,
    );
  } catch (error) {
    const decision = resolveNetworkErrorVerdict(error);
    return buildCheckResult(link, now() - startedAt, decision.verdict, decision.reason);
  }
}

export async function verifyLinksBatch(
  links: ExtractedLink[],
  options: {
    concurrency?: number;
    deps?: VerifierDeps;
    onResult?: (result: CheckResult) => void;
  } = {},
): Promise<CheckResult[]> {
  if (links.length === 0) {
    return [];
  }

  const concurrency = Math.max(
    1,
    Math.min(options.concurrency ?? MAX_FETCH_CONCURRENCY, links.length),
  );
  const results = new Array<CheckResult>(links.length);
  let cursor = 0;

  async function worker() {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= links.length) {
        return;
      }
      const result = await verifyUrl(links[index], options.deps);
      results[index] = result;
      options.onResult?.(result);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}
