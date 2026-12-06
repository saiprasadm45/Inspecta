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

function formatHttpUnavailableReason(status: number): string {
  if (status === 401 || status === 403) {
    return `AI summary unavailable right now (Gemini API key rejected — HTTP ${status}) — your checks are still 100% valid.`;
  }
  if (status === 429) {
    return "AI summary unavailable right now (Gemini API quota or rate limit reached — HTTP 429) — your checks are still 100% valid.";
  }
  if (status >= 400) {
    return `AI summary unavailable right now (Gemini API error HTTP ${status}) — your checks are still 100% valid.`;
  }
  return AI_UNAVAILABLE_MESSAGE;
}

const STREAM_ATTEMPT_CONFIGS = [
  { model: GEMINI_MODEL, includeThinkingBudgetZero: true },
] as const;

const GeminiListModelsSchema = z.object({
  models: z
    .array(
      z.object({
        name: z.string().min(1),
        supportedGenerationMethods: z.array(z.string()).optional(),
      }),
    )
    .optional(),
});

let cachedDiscoveredModel: string | null = null;

async function discoverGeminiModel(params: {
  apiKey: string;
  fetchFn: typeof fetch;
  signal: AbortSignal;
  exclude?: Set<string>;
}): Promise<string | null> {
  try {
    const res = await params.fetchFn(`${GEMINI_API_BASE}/models?pageSize=50`, {
      method: "GET",
      headers: { "x-goog-api-key": params.apiKey },
      signal: params.signal,
    });
    if (!res.ok) {
      console.warn(`[summary-stream] ListModels returned HTTP ${res.status}`);
      return null;
    }
    const parsed = GeminiListModelsSchema.safeParse(await res.json());
    if (!parsed.success || !parsed.data.models) {
      return null;
    }

    const candidates = parsed.data.models
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""))
      .filter(
        (id) =>
          id.includes("gemini") &&
          !/embedding|aqa|tts|image|imagen|veo|robotics|computer-use|audio|live/i.test(id) &&
          !params.exclude?.has(id),
      );

    console.warn(`[summary-stream] Available candidates: ${candidates.slice(0, 12).join(", ")}`);
    if (candidates.length === 0) {
      return null;
    }

    const preferred =
      candidates.find((id) => /^gemini-3\.5-flash$/i.test(id)) ??
      candidates.find((id) => /^gemini-flash-latest$/i.test(id)) ??
      candidates.find((id) => /^gemini-3.*flash/i.test(id)) ??
      candidates.find((id) => /^gemini-2\.5-flash(?!-lite)/i.test(id)) ??
      candidates.find((id) => /flash/i.test(id)) ??
      candidates[0];

    console.warn(`[summary-stream] Discovered available Gemini model: ${preferred}`);
    return preferred ?? null;
  } catch {
    return null;
  }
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
        console.warn("[summary-stream] GEMINI_API_KEY is not configured in server environment.");
        safeEnqueue({
          type: "unavailable",
          aiUnavailableReason:
            "AI summary unavailable right now (GEMINI_API_KEY is not configured on the server) — your checks are still 100% valid.",
        });
        controller.close();
        return;
      }

      const timeoutSignal = AbortSignal.timeout(timeoutMs);
      const signal = options.signal
        ? AbortSignal.any([options.signal, timeoutSignal])
        : timeoutSignal;

      try {
        let response: Response | null = null;
        let lastStatus = 0;

        const attemptModels: Array<{ model: string; includeThinkingBudgetZero: boolean }> = cachedDiscoveredModel
          ? [{ model: cachedDiscoveredModel, includeThinkingBudgetZero: false }, ...STREAM_ATTEMPT_CONFIGS]
          : [...STREAM_ATTEMPT_CONFIGS];

        const tryStreamModel = async (attempt: { model: string; includeThinkingBudgetZero: boolean }) => {
          const endpoint = `${GEMINI_API_BASE}/models/${attempt.model}:streamGenerateContent?alt=sse`;
          const generationConfig: Record<string, unknown> = {
            responseMimeType: "application/json",
            temperature: 0.2,
            maxOutputTokens: 2048,
          };
          if (attempt.includeThinkingBudgetZero) {
            generationConfig.thinkingConfig = { thinkingBudget: 0 };
          }
          return fetchFn(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: buildSummaryPrompt(input) }] }],
              generationConfig,
            }),
            signal,
          });
        };

        for (const attempt of attemptModels) {
          const candidateResponse = await tryStreamModel(attempt);

          if (candidateResponse.ok && candidateResponse.body) {
            response = candidateResponse;
            break;
          }

          lastStatus = candidateResponse.status;
          const errSnippet = await candidateResponse.text().catch(() => "");
          console.warn(
            `[summary-stream] ${attempt.model} (thinkingZero=${attempt.includeThinkingBudgetZero}) HTTP ${lastStatus}: ${errSnippet.slice(0, 200)}`,
          );
          if (lastStatus !== 400 && lastStatus !== 404) {
            response = candidateResponse;
            break;
          }
        }

        if ((!response || !response.ok) && (lastStatus === 400 || lastStatus === 404)) {
          if (lastStatus === 400) {
            const noThinkRes = await tryStreamModel({
              model: GEMINI_MODEL,
              includeThinkingBudgetZero: false,
            });
            if (noThinkRes.ok && noThinkRes.body) {
              response = noThinkRes;
            } else {
              lastStatus = noThinkRes.status;
            }
          }

          if (!response || !response.ok) {
            const exclude = new Set<string>([GEMINI_MODEL]);
            const discovered = await discoverGeminiModel({ apiKey, fetchFn, signal, exclude });
            if (discovered) {
              cachedDiscoveredModel = discovered;
              let discoveredRes = await tryStreamModel({
                model: discovered,
                includeThinkingBudgetZero: true,
              });
              if (discoveredRes.status === 400) {
                discoveredRes = await tryStreamModel({
                  model: discovered,
                  includeThinkingBudgetZero: false,
                });
              }
              if (discoveredRes.ok && discoveredRes.body) {
                response = discoveredRes;
              } else {
                lastStatus = discoveredRes.status;
              }
            }
          }
        }

        if (!response || !response.ok || !response.body) {
          if (lastStatus === 401 || lastStatus === 403 || lastStatus === 429) {
            safeEnqueue({
              type: "unavailable",
              aiUnavailableReason: formatHttpUnavailableReason(lastStatus),
            });
            controller.close();
            return;
          }

          const fallback = await generateAiSummary(input, { apiKey, fetchFn, timeoutMs });
          if (fallback.aiSummary) {
            safeEnqueue({ type: "done", aiSummary: fallback.aiSummary });
          } else {
            safeEnqueue({
              type: "unavailable",
              aiUnavailableReason: lastStatus
                ? formatHttpUnavailableReason(lastStatus)
                : (fallback.aiUnavailableReason ?? AI_UNAVAILABLE_MESSAGE),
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
          console.warn("[summary-stream] Streamed output failed schema check; retrying once.");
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
      } catch (error) {
        if (options.signal?.aborted) {
          return;
        }
        const isTimeout = error instanceof Error && (error.name === "TimeoutError" || /timed?\s*out/i.test(error.message));
        console.warn("[summary-stream] Failed:", isTimeout ? "timeout" : "network/fetch error");
        safeEnqueue({
          type: "unavailable",
          aiUnavailableReason: isTimeout
            ? "AI summary unavailable right now (Gemini API timed out) — your checks are still 100% valid."
            : "AI summary unavailable right now (could not reach Gemini API) — your checks are still 100% valid.",
        });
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
