import { describe, expect, it, vi } from "vitest";
import { TtlCache } from "@/lib/cache";
import { CACHE_TTL_MS } from "@/lib/constants";
import type { ExtractedLink } from "@/lib/linkClassifier";
import type { CheckResult } from "@/lib/types";
import { verifyUrl, type DnsLookupFn } from "@/lib/verifier";

const safeDnsLookup: DnsLookupFn = async () => [{ address: "93.184.216.34", family: 4 }];

function makeLink(url: string, overrides: Partial<ExtractedLink> = {}): ExtractedLink {
  return {
    id: `id-${url}`,
    url,
    rawUrl: url,
    host: new URL(url).hostname,
    linkType: "LIVE_DEMO",
    extractedFrom: "annotation",
    needsConfirmation: false,
    ...overrides,
  };
}

describe("TtlCache", () => {
  it("serves cached entries until TTL expires", () => {
    let now = 1_000_000;
    const cache = new TtlCache<string>(CACHE_TTL_MS, () => now);

    cache.set("key-1", "value-1");
    expect(cache.get("key-1")).toBe("value-1");
    expect(cache.size()).toBe(1);

    now += CACHE_TTL_MS - 1;
    expect(cache.get("key-1")).toBe("value-1");

    now += 1;
    expect(cache.get("key-1")).toBeUndefined();
    expect(cache.size()).toBe(0);
  });
});

describe("verifyUrl RAM cache integration", () => {
  it("caches external and GitHub checks by normalized URL and expires after 10 minutes", async () => {
    let now = 5_000_000;
    const cache = new TtlCache<CheckResult>(CACHE_TTL_MS, () => now);

    const fetchFn = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === "https://api.github.com/repos/alice/app") {
        return Response.json({
          full_name: "alice/app",
          archived: false,
          pushed_at: "2026-11-20T00:00:00Z",
          language: "TypeScript",
          size: 512,
        });
      }
      if (url === "https://api.github.com/repos/alice/app/languages") {
        return Response.json({ TypeScript: 9000, CSS: 1000 });
      }
      if (url === "https://api.github.com/repos/alice/app/readme") {
        return Response.json({ name: "README.md" });
      }
      return new Response("<html><body><h1>Live App</h1></body></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    });

    const first = await verifyUrl(
      makeLink("https://github.com/alice/app/", { id: "scan1", linkType: "GITHUB_REPO" }),
      { fetchFn, dnsLookupFn: safeDnsLookup, cache, githubToken: "", nowFn: () => now },
    );
    expect(first.verdict).toBe("HEALTHY");
    expect(first.cached).toBeUndefined();
    expect(fetchFn).toHaveBeenCalledTimes(3);

    // Repeat scan with different casing/trailing slash must hit RAM cache.
    const second = await verifyUrl(
      makeLink("https://GitHub.com/Alice/App", { id: "scan2", linkType: "GITHUB_REPO" }),
      { fetchFn, dnsLookupFn: safeDnsLookup, cache, githubToken: "", nowFn: () => now },
    );
    expect(second.id).toBe("scan2");
    expect(second.verdict).toBe("HEALTHY");
    expect(second.cached).toBe(true);
    expect(second.latencyMs).toBe(0);
    expect(fetchFn).toHaveBeenCalledTimes(3);

    // Advance clock past 10-minute TTL; cache must miss and re-fetch.
    now += CACHE_TTL_MS + 1;
    const third = await verifyUrl(
      makeLink("https://github.com/alice/app", { id: "scan3", linkType: "GITHUB_REPO" }),
      { fetchFn, dnsLookupFn: safeDnsLookup, cache, githubToken: "", nowFn: () => now },
    );
    expect(third.cached).toBeUndefined();
    expect(fetchFn).toHaveBeenCalledTimes(6);
  });
});
