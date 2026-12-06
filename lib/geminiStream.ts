import { z } from "zod";
import {
  AI_UNAVAILABLE_MESSAGE,
  GEMINI_API_BASE,
  GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
} from "@/lib/constants";
import { getServerEnv } from "@/lib/env";
import {
  buildSummaryPrompt,
  generateAiSummary,
  parseGeminiSummaryText,
  type AiSummaryRequest,
  type GeminiSummaryDeps,
} from "@/lib/geminiSummary";
import type { PartialAiSummary, SummaryStreamEvent } from "@/lib/summaryContract";

const encoder = new TextEncoder();

const GeminiSseChunkSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })).min(1),
        }),
      }),
    )
    .optional(),
});

function extractPartialJsonString(buffer: string, key: string): string | undefined {
  const keyMatch = new RegExp(`"${key}"\\s*:\\s*"`).exec(buffer);
  if (!keyMatch) {
    return undefined;
  }
  let idx = keyMatch.index + keyMatch[0].length;
  let result = "";
  while (idx < buffer.length) {
    const ch = buffer[idx];
    if (ch === "\\") {
      const next = buffer[idx + 1];
      if (next === undefined) {
        break;
      }
      if (next === "n") result += "\n";
      else if (next === "t") result += "\t";
      else if (next === "r") result += "\r";
      else result += next;
      idx += 2;
      continue;
    }
    if (ch === '"') {
      break;
    }
    result += ch;
    idx += 1;
  }
  return result;
}

function extractPartialFixes(buffer: string): string[] | undefined {
  const keyMatch = /"prioritized_fixes"\s*:\s*\[/.exec(buffer);
  if (!keyMatch) {
    return undefined;
  }
  const rest = buffer.slice(keyMatch.index + keyMatch[0].length);
  const items: string[] = [];
  let inString = false;
  let current = "";

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (!inString) {
      if (ch === '"') {
        inString = true;
        current = "";
      } else if (ch === "]") {
        break;
      }
      continue;
    }

    if (ch === "\\") {
      const next = rest[i + 1];
      if (next === undefined) {
        break;
      }
      if (next === "n") current += "\n";
      else if (next === "t") current += "\t";
      else current += next;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = false;
      if (current.trim()) {
        items.push(current);
      }
      if (items.length >= 5) {
        break;
      }
      continue;
    }
    current += ch;
  }

  return items.length > 0 ? items : undefined;
}

export function extractPartialAiSummary(rawBuffer: string): PartialAiSummary {
  const cleaned = rawBuffer
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  return {
    overall_tone: extractPartialJsonString(cleaned, "overall_tone"),
    summary_en: extractPartialJsonString(cleaned, "summary_en"),
    recruiter_view: extractPartialJsonString(cleaned, "recruiter_view"),
    prioritized_fixes: extractPartialFixes(cleaned),
  };
}

function encodeEvent(event: SummaryStreamEvent): Uint8Array {
  return encoder.encode(`${JSON.stringify(event)}\n`);
}

export function createAiSummaryNdjsonStream(
  input: AiSummaryRequest,
  options: GeminiSummaryDeps & { signal?: AbortSignal } = {},
): ReadableStream<Uint8Array> {
  const apiKey = options.apiKey ?? getServerEnv().GEMINI_API_KEY;
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? GEMINI_TIMEOUT_MS;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const safeEnqueue = (event: SummaryStreamEvent) => {
        if (!options.signal?.aborted) {
          controller.enqueue(encodeEvent(event));
        }
      };

      if (!apiKey) {
        safeEnqueue({ type: "unavailable", aiUnavailableReason: AI_UNAVAILABLE_MESSAGE });
        controller.close();
        return;
      }

      const endpoint = `${GEMINI_API_BASE}/models/${GEMINI_MODEL}:streamGenerateContent?alt=sse`;
      const timeoutSignal = AbortSignal.timeout(timeoutMs);
      const signal = options.signal
        ? AbortSignal.any([options.signal, timeoutSignal])
        : timeoutSignal;

      try {
        const response = await fetchFn(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: buildSummaryPrompt(input) }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
              maxOutputTokens: 2048,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          signal,
        });

        if (!response.ok || !response.body) {
          const fallback = await generateAiSummary(input, { apiKey, fetchFn, timeoutMs });
          if (fallback.aiSummary) {
            safeEnqueue({ type: "done", aiSummary: fallback.aiSummary });
          } else {
            safeEnqueue({
              type: "unavailable",
              aiUnavailableReason: fallback.aiUnavailableReason ?? AI_UNAVAILABLE_MESSAGE,
            });
          }
          controller.close();
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = "";
        let rawJsonText = "";
        let lastSnapshot = "";

        const processSseLine = (line: string) => {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) {
            return;
          }
          const jsonText = trimmed.slice(5).trim();
          if (!jsonText || jsonText === "[DONE]") {
            return;
          }
          try {
            const parsed = GeminiSseChunkSchema.safeParse(JSON.parse(jsonText));
            const delta = parsed.success
              ? parsed.data.candidates?.[0]?.content.parts.map((p) => p.text ?? "").join("") ?? ""
              : "";
            if (!delta) {
              return;
            }
            rawJsonText += delta;
            const partial = extractPartialAiSummary(rawJsonText);
            const snapshot = JSON.stringify(partial);
            if (snapshot !== lastSnapshot) {
              lastSnapshot = snapshot;
              safeEnqueue({ type: "chunk", partial });
            }
          } catch {
            // Ignore partial SSE framing errors until final parse.
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }
          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split("\n");
          sseBuffer = lines.pop() ?? "";

          for (const line of lines) {
            processSseLine(line);
          }
        }

        if (sseBuffer.trim()) {
          processSseLine(sseBuffer);
        }

        const finalized = parseGeminiSummaryText(rawJsonText);
        if (finalized) {
          safeEnqueue({ type: "done", aiSummary: finalized });
        } else {
          const retry = await generateAiSummary(input, { apiKey, fetchFn, timeoutMs });
          if (retry.aiSummary) {
            safeEnqueue({ type: "done", aiSummary: retry.aiSummary });
          } else {
            safeEnqueue({
              type: "unavailable",
              aiUnavailableReason: retry.aiUnavailableReason ?? AI_UNAVAILABLE_MESSAGE,
            });
          }
        }
      } catch {
        safeEnqueue({ type: "unavailable", aiUnavailableReason: AI_UNAVAILABLE_MESSAGE });
      } finally {
        try {
          controller.close();
        } catch {
          // Stream already closed.
        }
      }
    },
  });
}
