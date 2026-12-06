import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/summary/route";
import { AI_UNAVAILABLE_MESSAGE } from "@/lib/constants";

describe("POST /api/summary", () => {
  it("rejects malformed payloads with 400", async () => {
    const badRes = await POST(
      new Request("http://localhost/api/summary", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileName: "" }),
      }),
    );
    expect(badRes.status).toBe(400);
  });

  it("returns HTTP 200 with graceful fallback when Gemini key is absent or unavailable", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "";

    try {
      const res = await POST(
        new Request("http://localhost/api/summary", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            fileName: "resume.pdf",
            proofScore: 100,
            summaryCounts: {
              total: 1,
              healthy: 1,
              warning: 0,
              dead: 0,
              botProtected: 0,
              unverified: 0,
            },
            checks: [
              {
                id: "1",
                url: "https://example.com",
                host: "example.com",
                linkType: "PORTFOLIO",
                verdict: "HEALTHY",
                reason: "Page loads cleanly",
                latencyMs: 42,
              },
            ],
            claimMatches: [],
          }),
        }),
      );

      expect(res.status).toBe(200);
      const json = (await res.json()) as {
        aiSummary: unknown;
        aiUnavailableReason?: string;
      };
      expect(json.aiSummary).toBeNull();
      expect(json.aiUnavailableReason).toBe(AI_UNAVAILABLE_MESSAGE);
    } finally {
      if (prevKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });
});
