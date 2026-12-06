import { describe, expect, it, vi } from "vitest";
import { AI_UNAVAILABLE_MESSAGE, GEMINI_MAX_PROMPT_CHARS } from "@/lib/constants";
import {
  buildBoundedSummaryPayload,
  generateAiSummary,
  parseGeminiSummaryText,
  type AiSummaryRequest,
} from "@/lib/geminiSummary";

const sampleRequest: AiSummaryRequest = {
  fileName: "alex_resume.pdf",
  proofScore: 75,
  summaryCounts: {
    total: 3,
    healthy: 2,
    warning: 0,
    dead: 1,
    botProtected: 0,
    unverified: 0,
  },
  checks: [
    {
      id: "c1",
      url: "https://github.com/alex/app",
      host: "github.com",
      linkType: "GITHUB_REPO",
      verdict: "HEALTHY",
      reason: "Public GitHub repository verified",
      latencyMs: 120,
    },
    {
      id: "c2",
      url: "https://demo.alex.dev",
      host: "demo.alex.dev",
      linkType: "LIVE_DEMO",
      verdict: "DEAD",
      reason: "Page not found (HTTP 404)",
      latencyMs: 90,
      httpStatus: 404,
      htmlSnippet: "<html><body>Not Found</body></html>",
    },
    {
      id: "c3",
      url: "mailto:alex@gmail.com",
      host: "gmail.com",
      linkType: "EMAIL",
      verdict: "HEALTHY",
      reason: "Email format looks valid",
      latencyMs: 0,
    },
  ],
  claimMatches: [],
};

function geminiJsonEnvelope(text: string) {
  return Response.json({
    candidates: [{ content: { parts: [{ text }] } }],
  });
}

describe("geminiSummary", () => {
  it("parses valid JSON and strips optional markdown code fences", () => {
    const valid = parseGeminiSummaryText(
      '```json\n{"summary_en":"Strong GitHub repo, one dead demo link.","recruiter_view":"Fix the 404 demo before applying.","prioritized_fixes":["Fix #1: restore demo.alex.dev"],"overall_tone":"Needs Polish"}\n```',
    );
    expect(valid).toEqual({
      summary_en: "Strong GitHub repo, one dead demo link.",
      recruiter_view: "Fix the 404 demo before applying.",
      prioritized_fixes: ["Fix #1: restore demo.alex.dev"],
      overall_tone: "Needs Polish",
    });
  });

  it("retries ONCE on malformed JSON and succeeds if retry conforms to schema", async () => {
    let calls = 0;
    const fetchFn = vi.fn<typeof fetch>(async (input, init) => {
      calls += 1;
      expect(String(input)).not.toContain("test-gemini-key");
      expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-gemini-key");

      if (calls === 1) {
        return geminiJsonEnvelope("not-valid-json");
      }
      return geminiJsonEnvelope(
        JSON.stringify({
          summary_en: "Solid resume with one broken demo.",
          recruiter_view: "Recruiters may bounce on the 404 demo link.",
          prioritized_fixes: ["Fix demo.alex.dev 404"],
          overall_tone: "Needs Polish",
        }),
      );
    });

    const result = await generateAiSummary(sampleRequest, {
      fetchFn,
      apiKey: "test-gemini-key",
    });

    expect(calls).toBe(2);
    expect(result.aiSummary?.overall_tone).toBe("Needs Polish");
    expect(result.aiUnavailableReason).toBeUndefined();
  });

  it("skips AI card after 2 malformed responses or on rate-limit/missing key/timeout", async () => {
    // Missing key
    const noKeyFetch = vi.fn<typeof fetch>();
    const missingKeyRes = await generateAiSummary(sampleRequest, {
      fetchFn: noKeyFetch,
      apiKey: "",
    });
    expect(noKeyFetch).not.toHaveBeenCalled();
    expect(missingKeyRes).toEqual({
      aiSummary: null,
      aiUnavailableReason: AI_UNAVAILABLE_MESSAGE,
    });

    // Twice non-conforming (>5 prioritized fixes)
    const badSchemaFetch = vi.fn<typeof fetch>(async () =>
      geminiJsonEnvelope(
        JSON.stringify({
          summary_en: "Summary",
          recruiter_view: "View",
          prioritized_fixes: ["1", "2", "3", "4", "5", "6"],
          overall_tone: "Tone",
        }),
      ),
    );
    const badSchemaRes = await generateAiSummary(sampleRequest, {
      fetchFn: badSchemaFetch,
      apiKey: "test-key",
    });
    expect(badSchemaFetch).toHaveBeenCalledTimes(2);
    expect(badSchemaRes.aiSummary).toBeNull();
    expect(badSchemaRes.aiUnavailableReason).toBe(AI_UNAVAILABLE_MESSAGE);

    // 429 quota exhausted
    const quotaFetch = vi.fn<typeof fetch>(
      async () => new Response("quota exceeded", { status: 429 }),
    );
    const quotaRes = await generateAiSummary(sampleRequest, {
      fetchFn: quotaFetch,
      apiKey: "test-key",
    });
    expect(quotaRes.aiSummary).toBeNull();
    expect(quotaRes.aiUnavailableReason).toBe(AI_UNAVAILABLE_MESSAGE);

    // Timeout
    const timeoutFetch = vi.fn<typeof fetch>(async () => {
      throw new DOMException("Timed out", "TimeoutError");
    });
    const timeoutRes = await generateAiSummary(sampleRequest, {
      fetchFn: timeoutFetch,
      apiKey: "test-key",
    });
    expect(timeoutRes.aiSummary).toBeNull();
    expect(timeoutRes.aiUnavailableReason).toBe(AI_UNAVAILABLE_MESSAGE);
  });

  it("caps structured payload within ~4k token char budget", () => {
    const manyChecks = Array.from({ length: 45 }, (_, i) => ({
      id: `id-${i}`,
      url: `https://demo-${i}.vercel.app/project-path`,
      host: `demo-${i}.vercel.app`,
      linkType: "LIVE_DEMO" as const,
      verdict: "HEALTHY" as const,
      reason: "Page loads cleanly",
      latencyMs: 50,
      htmlSnippet: "x".repeat(400),
    }));

    const serialized = buildBoundedSummaryPayload({
      ...sampleRequest,
      checks: manyChecks,
    });
    expect(serialized.length).toBeLessThanOrEqual(GEMINI_MAX_PROMPT_CHARS);
  });
});
