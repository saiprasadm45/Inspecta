import { z } from "zod";
import { AI_UNAVAILABLE_MESSAGE } from "@/lib/constants";
import { SummaryStreamEventSchema, type SummaryStreamEvent } from "@/lib/summaryContract";
import { AiSummarySchema, type CheckResult, type ClaimMatch, type ScanSummaryCounts } from "@/lib/types";

const JsonFallbackSchema = z.object({
  aiSummary: AiSummarySchema.nullable(),
  aiUnavailableReason: z.string().optional(),
});

export type SummaryStreamInput = {
  fileName: string;
  proofScore: number;
  summaryCounts: ScanSummaryCounts;
  checks: CheckResult[];
  claimMatches: ClaimMatch[];
};

export async function streamSummaryRequest(
  payload: SummaryStreamInput,
  handlers: {
    signal?: AbortSignal;
    onEvent: (event: SummaryStreamEvent) => void;
  },
): Promise<void> {
  const response = await fetch("/api/summary", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/x-ndjson",
    },
    body: JSON.stringify(payload),
    signal: handlers.signal,
  });

  if (!response.ok) {
    handlers.onEvent({ type: "unavailable", aiUnavailableReason: AI_UNAVAILABLE_MESSAGE });
    return;
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/x-ndjson") || !response.body) {
    const parsed = JsonFallbackSchema.safeParse(await response.json().catch(() => null));
    if (parsed.success && parsed.data.aiSummary) {
      handlers.onEvent({ type: "done", aiSummary: parsed.data.aiSummary });
      return;
    }
    handlers.onEvent({
      type: "unavailable",
      aiUnavailableReason: parsed.success
        ? (parsed.data.aiUnavailableReason ?? AI_UNAVAILABLE_MESSAGE)
        : AI_UNAVAILABLE_MESSAGE,
    });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let receivedTerminal = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          continue;
        }
        const parsed = SummaryStreamEventSchema.safeParse(JSON.parse(trimmed));
        if (parsed.success) {
          if (parsed.data.type === "done" || parsed.data.type === "unavailable") {
            receivedTerminal = true;
          }
          handlers.onEvent(parsed.data);
        }
      }
    }

    const tail = buffer.trim();
    if (tail) {
      const parsed = SummaryStreamEventSchema.safeParse(JSON.parse(tail));
      if (parsed.success) {
        if (parsed.data.type === "done" || parsed.data.type === "unavailable") {
          receivedTerminal = true;
        }
        handlers.onEvent(parsed.data);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  if (!receivedTerminal && !handlers.signal?.aborted) {
    handlers.onEvent({ type: "unavailable", aiUnavailableReason: AI_UNAVAILABLE_MESSAGE });
  }
}
