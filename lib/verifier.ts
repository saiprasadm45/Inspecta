import { lookup } from "node:dns/promises";
import { checkResultCache, type TtlCache } from "@/lib/cache";
import {
  BROWSER_ACCEPT_HEADER,
  BROWSER_USER_AGENT,
  FETCH_TIMEOUT_MS,
  MAX_FETCH_CONCURRENCY,
  MAX_HTML_INSPECT_BYTES,
  MAX_REDIRECT_HOPS,
  VERDICT_REASONS,
} from "@/lib/constants";
import { checkEmail } from "@/lib/emailCheck";
import { verifyGitHubRepo } from "@/lib/githubVerifier";
import { inspectHtmlContent } from "@/lib/htmlInspector";
import { normalizeTarget, type ExtractedLink } from "@/lib/linkClassifier";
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
  cache?: TtlCache<CheckResult>;
  githubToken?: string;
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

/** Strips resume-specific context before storing URL verdict facts in the shared 10-min RAM cache. */
function stripResumeContextForCache(result: CheckResult): CheckResult {
  return {
    ...result,
    rawUrl: undefined,
    extractedFrom: undefined,
    needsConfirmation: undefined,
    anchorText: undefined,
    contextText: undefined,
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
      "Accept-Language": "en-US,en;q=0.9",
      "Upgrade-Insecure-Requests": "1",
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
  timeoutMs: number,
): Promise<{ ok: true } | { ok: false; verdict: CheckResult["verdict"]; reason: string }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(Object.assign(new Error("DNS lookup timed out"), { code: "ETIMEDOUT" }));
      }, timeoutMs);
    });
    const addresses = await Promise.race([dnsLookupFn(hostname), timeoutPromise]);
    if (addresses.some((entry) => isPrivateOrReservedIp(entry.address))) {
      return { ok: false, verdict: "UNVERIFIED", reason: VERDICT_REASONS.SSRF_BLOCKED };
    }
    return { ok: true };
  } catch (error) {
    const decision = resolveNetworkErrorVerdict(error);
    return { ok: false, verdict: decision.verdict, reason: decision.reason };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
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
  const cache = deps.cache ?? (deps.fetchFn ? undefined : checkResultCache);

  if (link.linkType === "EMAIL" || link.url.toLowerCase().startsWith("mailto:")) {
    return checkEmail(link);
  }

  const cacheKey = normalizeTarget(link.url)?.dedupKey ?? link.url.toLowerCase();
  const cached = cache?.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      id: link.id,
      rawUrl: link.rawUrl,
      extractedFrom: link.extractedFrom,
      needsConfirmation: link.needsConfirmation,
      anchorText: link.anchorText,
      contextText: link.contextText,
      cached: true,
      latencyMs: 0,
    };
  }

  if (link.linkType === "GITHUB_REPO") {
    const repoResult = await verifyGitHubRepo(link, {
      fetchFn,
      githubToken: deps.githubToken,
      timeoutMs,
      nowFn: now,
    });
    const isTransientRateLimit =
      repoResult.verdict === "UNVERIFIED" &&
      (repoResult.httpStatus === 403 || repoResult.httpStatus === 429 || repoResult.httpStatus === undefined);
    if (!isTransientRateLimit || repoResult.httpStatus === 404) {
      cache?.set(cacheKey, stripResumeContextForCache(repoResult));
    }
    return repoResult;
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
      const dnsCheck = await verifyDnsSafe(currentHostname, dnsLookupFn, timeoutMs);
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

      const result = buildCheckResult(link, now() - startedAt, decision.verdict, decision.reason, {
        httpStatus: status >= 100 && status <= 999 ? status : undefined,
        finalUrl: currentUrl !== link.url ? currentUrl : undefined,
        htmlSnippet:
          status >= 200 && status < 300 && contentType.includes("text/html") && bodySnippet
            ? bodySnippet.slice(0, 2000)
            : undefined,
      });

      if (decision.verdict !== "UNVERIFIED") {
        cache?.set(cacheKey, stripResumeContextForCache(result));
      }
      return result;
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
