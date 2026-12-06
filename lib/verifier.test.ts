import { describe, expect, it, vi } from "vitest";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { isPrivateOrReservedIp, validateFetchTargetUrl } from "@/lib/ssrf";
import { resolveHttpStatusVerdict, resolveNetworkErrorVerdict } from "@/lib/verdictMachine";
import { verifyLinksBatch, verifyUrl, type DnsLookupFn } from "@/lib/verifier";

function makeLink(url: string, overrides: Partial<ExtractedLink> = {}): ExtractedLink {
  let host = "example.com";
  try {
    host = new URL(url).hostname || "example.com";
  } catch {
    host = "invalid";
  }
  return {
    id: `link-${url}`,
    url,
    rawUrl: url,
    host,
    linkType: "LIVE_DEMO",
    extractedFrom: "annotation",
    needsConfirmation: false,
    ...overrides,
  };
}

const safeDnsLookup: DnsLookupFn = async () => [{ address: "93.184.216.34", family: 4 }];

function makeNodeError(message: string, code: string, name = "Error"): Error {
  const cause = Object.assign(new Error(message), { code });
  const err = new Error("fetch failed", { cause });
  err.name = name;
  return err;
}

describe("verdictMachine", () => {
  it("maps HTTP statuses to the exact 5-state Verdict contract", () => {
    expect(
      resolveHttpStatusVerdict({ status: 200, headers: new Headers() }).verdict,
    ).toBe("HEALTHY");

    expect(
      resolveHttpStatusVerdict({
        status: 200,
        headers: new Headers(),
        bodySnippet: "Application error: a client-side exception",
        inspectBody: () => ({ verdict: "WARNING", reason: "Broken shell" }),
      }).verdict,
    ).toBe("WARNING");

    expect(
      resolveHttpStatusVerdict({ status: 404, headers: new Headers() }).verdict,
    ).toBe("DEAD");
    expect(
      resolveHttpStatusVerdict({ status: 410, headers: new Headers() }).verdict,
    ).toBe("DEAD");

    expect(
      resolveHttpStatusVerdict({ status: 999, headers: new Headers() }).verdict,
    ).toBe("BOT_PROTECTED");
    expect(
      resolveHttpStatusVerdict({ status: 429, headers: new Headers() }).verdict,
    ).toBe("BOT_PROTECTED");
    expect(
      resolveHttpStatusVerdict({
        status: 403,
        headers: new Headers({ "cf-ray": "abc123" }),
      }).verdict,
    ).toBe("BOT_PROTECTED");
    expect(
      resolveHttpStatusVerdict({
        status: 403,
        headers: new Headers(),
        bodySnippet: "Just a moment... Enable JavaScript and cookies to continue",
      }).verdict,
    ).toBe("BOT_PROTECTED");
  });

  it("never marks ambiguous statuses or timeouts as DEAD", () => {
    const neverDeadStatuses = [400, 401, 403, 405, 418, 429, 451, 500, 502, 503, 504, 999];
    for (const status of neverDeadStatuses) {
      const decision = resolveHttpStatusVerdict({ status, headers: new Headers() });
      expect(decision.verdict).not.toBe("DEAD");
    }

    const timeoutErr = new DOMException("The operation timed out", "TimeoutError");
    expect(resolveNetworkErrorVerdict(timeoutErr).verdict).toBe("UNVERIFIED");

    const transientErr = makeNodeError("socket hang up", "ECONNRESET");
    expect(resolveNetworkErrorVerdict(transientErr).verdict).toBe("UNVERIFIED");

    const tempDnsErr = makeNodeError("temporary failure", "EAI_AGAIN");
    expect(resolveNetworkErrorVerdict(tempDnsErr).verdict).toBe("UNVERIFIED");
  });

  it("marks confirmed DNS, connection refused, and invalid TLS errors as DEAD", () => {
    expect(resolveNetworkErrorVerdict(makeNodeError("not found", "ENOTFOUND")).verdict).toBe("DEAD");
    expect(resolveNetworkErrorVerdict(makeNodeError("refused", "ECONNREFUSED")).verdict).toBe("DEAD");
    expect(resolveNetworkErrorVerdict(makeNodeError("expired", "CERT_HAS_EXPIRED")).verdict).toBe("DEAD");
    expect(
      resolveNetworkErrorVerdict(makeNodeError("wrong host", "ERR_TLS_CERT_ALTNAME_INVALID")).verdict,
    ).toBe("DEAD");
  });
});

describe("SSRF blocklist", () => {
  it("blocks private IPv4/IPv6 ranges, metadata hosts, and unsafe schemes", async () => {
    const blockedUrls = [
      "http://localhost:3000",
      "http://127.0.0.1/admin",
      "http://0.0.0.0/",
      "http://10.0.0.1/internal",
      "http://172.16.0.5/",
      "http://192.168.1.1/",
      "http://169.254.169.254/latest/meta-data/",
      "http://2130706433/",
      "http://[::1]/",
      "http://[::ffff:127.0.0.1]/",
      "https://api.internal/health",
      "https://nas.local/",
      "https://metadata.google.internal/",
      "javascript:alert(1)",
      "file:///etc/passwd",
    ];

    const fetchFn = vi.fn<typeof fetch>();

    for (const url of blockedUrls) {
      expect(validateFetchTargetUrl(url).ok).toBe(false);
      const res = await verifyUrl(makeLink(url), { fetchFn, dnsLookupFn: safeDnsLookup });
      expect(res.verdict).toBe("UNVERIFIED");
    }

    expect(fetchFn).not.toHaveBeenCalled();
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:7f00:1")).toBe(true);
  });

  it("blocks DNS rebinding when a public hostname resolves to a private IP", async () => {
    const fetchFn = vi.fn<typeof fetch>();
    const rebindingDns: DnsLookupFn = async () => [{ address: "10.0.0.42", family: 4 }];

    const res = await verifyUrl(makeLink("https://evil-rebind.example/"), {
      fetchFn,
      dnsLookupFn: rebindingDns,
    });

    expect(res.verdict).toBe("UNVERIFIED");
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("verifyUrl fetch behavior", () => {
  it("sends browser-like headers with AbortSignal and handles 200 HTML cleanly", async () => {
    const fetchFn = vi.fn<typeof fetch>(async (_input, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers["User-Agent"]).toContain("Mozilla/5.0");
      expect(headers.Accept).toContain("text/html");
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(init?.redirect).toBe("manual");

      return new Response("<html><body><h1>Portfolio</h1></body></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    });

    const result = await verifyUrl(makeLink("https://alice.dev"), {
      fetchFn,
      dnsLookupFn: safeDnsLookup,
    });

    expect(result.verdict).toBe("HEALTHY");
    expect(result.httpStatus).toBe(200);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("retries ONCE on transient network errors, and NEVER retries 403 or 429", async () => {
    let attempts = 0;
    const transientThenOk = vi.fn<typeof fetch>(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw makeNodeError("connection reset", "ECONNRESET");
      }
      return new Response("ok", { status: 200, headers: { "content-type": "text/plain" } });
    });

    const recovered = await verifyUrl(makeLink("https://flaky.example"), {
      fetchFn: transientThenOk,
      dnsLookupFn: safeDnsLookup,
    });
    expect(recovered.verdict).toBe("HEALTHY");
    expect(transientThenOk).toHaveBeenCalledTimes(2);

    const always429 = vi.fn<typeof fetch>(async () => new Response("slow down", { status: 429 }));
    const limited = await verifyUrl(makeLink("https://ratelimited.example"), {
      fetchFn: always429,
      dnsLookupFn: safeDnsLookup,
    });
    expect(limited.verdict).toBe("BOT_PROTECTED");
    expect(always429).toHaveBeenCalledTimes(1);

    const always403 = vi.fn<typeof fetch>(async () => new Response("denied", { status: 403 }));
    const forbidden = await verifyUrl(makeLink("https://forbidden.example"), {
      fetchFn: always403,
      dnsLookupFn: safeDnsLookup,
    });
    expect(forbidden.verdict).toBe("UNVERIFIED");
    expect(always403).toHaveBeenCalledTimes(1);
  });

  it("follows up to 5 safe redirects, detects >5 hops, loops, and SSRF redirects", async () => {
    const safeRedirectFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === "https://old.example/") {
        return new Response(null, { status: 301, headers: { location: "https://new.example/app" } });
      }
      return new Response("<html>ok</html>", { status: 200, headers: { "content-type": "text/html" } });
    });

    const redirected = await verifyUrl(makeLink("https://old.example/"), {
      fetchFn: safeRedirectFetch,
      dnsLookupFn: safeDnsLookup,
    });
    expect(redirected.verdict).toBe("HEALTHY");
    expect(redirected.finalUrl).toBe("https://new.example/app");

    // >5 redirect chain
    let hopCount = 0;
    const deepChainFetch = vi.fn<typeof fetch>(async () => {
      hopCount += 1;
      return new Response(null, {
        status: 302,
        headers: { location: `https://hop.example/step-${hopCount}` },
      });
    });
    const tooMany = await verifyUrl(makeLink("https://hop.example/start"), {
      fetchFn: deepChainFetch,
      dnsLookupFn: safeDnsLookup,
    });
    expect(tooMany.verdict).toBe("UNVERIFIED");
    expect(tooMany.reason).toContain("5 hops");

    // Loop A -> B -> A
    const loopFetch = vi.fn<typeof fetch>(async (input) => {
      const next = String(input).endsWith("/a") ? "https://loop.example/b" : "https://loop.example/a";
      return new Response(null, { status: 302, headers: { location: next } });
    });
    const looped = await verifyUrl(makeLink("https://loop.example/a"), {
      fetchFn: loopFetch,
      dnsLookupFn: safeDnsLookup,
    });
    expect(looped.verdict).toBe("UNVERIFIED");
    expect(looped.reason.toLowerCase()).toContain("loop");

    // SSRF via redirect Location
    const ssrfRedirectFetch = vi.fn<typeof fetch>(async () => {
      return new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/latest/meta-data/" },
      });
    });
    const blockedRedirect = await verifyUrl(makeLink("https://public.example/go"), {
      fetchFn: ssrfRedirectFetch,
      dnsLookupFn: safeDnsLookup,
    });
    expect(blockedRedirect.verdict).toBe("UNVERIFIED");
    expect(ssrfRedirectFetch).toHaveBeenCalledTimes(1);
  });
});

describe("verifyLinksBatch", () => {
  it("caps concurrent fetches at 6 and preserves ordering while streaming results", async () => {
    let active = 0;
    let peakActive = 0;
    const streamed: string[] = [];

    const fetchFn = vi.fn<typeof fetch>(async () => {
      active += 1;
      peakActive = Math.max(peakActive, active);
      await new Promise((resolve) => setTimeout(resolve, 15));
      active -= 1;
      return new Response("ok", { status: 200, headers: { "content-type": "text/plain" } });
    });

    const links = Array.from({ length: 20 }, (_, i) =>
      makeLink(`https://demo-${i + 1}.example/`, { id: `id-${i + 1}` }),
    );

    const results = await verifyLinksBatch(links, {
      deps: { fetchFn, dnsLookupFn: safeDnsLookup },
      onResult: (res) => streamed.push(res.id),
    });

    expect(peakActive).toBeLessThanOrEqual(6);
    expect(peakActive).toBe(6);
    expect(results).toHaveLength(20);
    expect(results.map((r) => r.id)).toEqual(links.map((l) => l.id));
    expect(streamed).toHaveLength(20);
  });
});
