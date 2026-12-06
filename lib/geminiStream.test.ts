import { describe, expect, it, vi } from "vitest";
import { createAiSummaryNdjsonStream, extractPartialAiSummary } from "@/lib/geminiStream";
import type { AiSummaryRequest } from "@/lib/geminiSummary";
import { SummaryStreamEventSchema } from "@/lib/summaryContract";

const sampleInput: AiSummaryRequest = {
  fileName: "alex_resume.pdf",
  proofScore: 92,
  summaryCounts: {
    total: 2,
    healthy: 2,
    warning: 0,
    dead: 0,
    botProtected: 0,
    unverified: 0,
  },
  checks: [
    {
      id: "c1",
      url: "https://proof.vercel.app",
      host: "proof.vercel.app",
      linkType: "LIVE_DEMO",
      verdict: "HEALTHY",
      reason: "Page loads cleanly",
      latencyMs: 80,
      httpStatus: 200,
    },
    {
      id: "c2",
      url: "mailto:alex@example.com",
      host: "example.com",
      linkType: "EMAIL",
      verdict: "HEALTHY",
      reason: "Email format looks valid",
      latencyMs: 0,
    },
  ],
  claimMatches: [],
};

describe("geminiStream", () => {
  it("extracts partial JSON fields incrementally before closing braces", () => {
    const partial = extractPartialAiSummary(
      '{"overall_tone": "Strong", "summary_en": "Live demo responds cleanly',
    );
    expect(partial.overall_tone).toBe("Strong");
    expect(partial.summary_en).toBe("Live demo responds cleanly");
    expect(partial.recruiter_view).toBeUndefined();
  });

  it("streams progressive NDJSON chunks and finalizes validated AiSummary", async () => {
    const ssePayloads = [
      'data: {"candidates":[{"content":{"parts":[{"text":"{\\"overall_tone\\": \\"Strong\\", \\"summary_en\\": \\"Both links"}]}}]}\n\n',
      'data: {"candidates":[{"content":{"parts":[{"text":" verified cleanly.\\", \\"recruiter_view\\": \\"Strong first impression.\\", \\"prioritized_fixes\\": [\\"Keep README updated.\\"]}"}]}}]}\n\n',
    ];

    const sseBody = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        for (const chunk of ssePayloads) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      },
    });

    const fetchFn = vi.fn<typeof fetch>(async () => {
      return new Response(sseBody, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    });

    const ndjsonStream = createAiSummaryNdjsonStream(sampleInput, {
      apiKey: "test-key",
      fetchFn,
    });

    const text = await new Response(ndjsonStream).text();
    const events = text
      .trim()
      .split("\n")
      .map((line) => SummaryStreamEventSchema.parse(JSON.parse(line)));

    const chunkEvents = events.filter((e) => e.type === "chunk");
    const doneEvent = events.find((e) => e.type === "done");

    expect(chunkEvents.length).toBeGreaterThanOrEqual(2);
    expect(chunkEvents[0].partial.summary_en).toBe("Both links");
    expect(doneEvent?.type).toBe("done");
    if (doneEvent?.type === "done") {
      expect(doneEvent.aiSummary.summary_en).toBe("Both links verified cleanly.");
      expect(doneEvent.aiSummary.prioritized_fixes).toEqual(["Keep README updated."]);
    }
  });
});
