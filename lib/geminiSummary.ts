import { z } from "zod";
import {
  AI_UNAVAILABLE_MESSAGE,
  GEMINI_API_BASE,
  GEMINI_MAX_PROMPT_CHARS,
  GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
} from "@/lib/constants";
import { getServerEnv } from "@/lib/env";
import {
  AiSummarySchema,
  CheckResultSchema,
  ClaimMatchSchema,
  ScanSummaryCountsSchema,
  type AiSummary,
} from "@/lib/types";

export const AiSummaryRequestSchema = z.object({
  fileName: z.string().min(1),
  proofScore: z.number().min(0).max(100),
  summaryCounts: ScanSummaryCountsSchema,
  checks: z.array(CheckResultSchema),
  claimMatches: z.array(ClaimMatchSchema).optional(),
});

export type AiSummaryRequest = z.infer<typeof AiSummaryRequestSchema>;

export type AiSummaryResponse = {
  aiSummary: AiSummary | null;
  aiUnavailableReason?: string;
};

export type GeminiSummaryDeps = {
  fetchFn?: typeof fetch;
  apiKey?: string;
  timeoutMs?: number;
};

const GeminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string() })).min(1),
        }),
      }),
    )
    .min(1),
});

export function buildBoundedSummaryPayload(input: AiSummaryRequest): string {
  const compactChecks = input.checks.map((c) => ({
    url: c.url,
    host: c.host,
    linkType: c.linkType,
    verdict: c.verdict,
    reason: c.reason,
    httpStatus: c.httpStatus,
    finalUrl: c.finalUrl,
    emailSuggestion: c.emailSuggestion,
    repoMeta: c.repoMeta
      ? {
          fullName: c.repoMeta.fullName,
          archived: c.repoMeta.archived,
          hasReadme: c.repoMeta.hasReadme,
          pushedAt: c.repoMeta.pushedAt,
          primaryLanguage: c.repoMeta.primaryLanguage,
          languages: c.repoMeta.languages,
          renamedTo: c.repoMeta.renamedTo,
        }
      : undefined,
    htmlSnippet: c.htmlSnippet ? c.htmlSnippet.slice(0, 350) : undefined,
  }));

  const payload = {
    fileName: input.fileName,
    proofScore: input.proofScore,
    summaryCounts: input.summaryCounts,
    checks: compactChecks,
    claimMatches: input.claimMatches ?? [],
  };

  const serialized = JSON.stringify(payload);
  if (serialized.length <= GEMINI_MAX_PROMPT_CHARS) {
    return serialized;
  }

  // Drop optional HTML snippets first to respect the ~4k token budget (FR-24).
  const withoutSnippets = JSON.stringify({
    ...payload,
    checks: compactChecks.map((check) => ({ ...check, htmlSnippet: undefined })),
  });
  return withoutSnippets.slice(0, GEMINI_MAX_PROMPT_CHARS);
}

export function parseGeminiSummaryText(rawText: string): AiSummary | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsedJson: unknown = JSON.parse(cleaned);
    const validated = AiSummarySchema.safeParse(parsedJson);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

export function buildSummaryPrompt(input: AiSummaryRequest, retryHint = false): string {
  const structuredJson = buildBoundedSummaryPayload(input);
  const lines = [
    "You are a technical recruiter reviewing deterministic link-verification facts for a candidate resume.",
    "Never invent verdicts or accuse the candidate of lying; summarize only the provided facts.",
    "Return strictly valid JSON with keys:",
    '- "summary_en": concise 2-3 sentence assessment in plain English.',
    '- "recruiter_view": 1-2 sentences on how a recruiter experiences these links/projects.',
    '- "prioritized_fixes": array of at most 5 concrete action items ordered by impact.',
    '- "overall_tone": short label (e.g. "Strong", "Needs Polish", "At Risk").',
    `Verification JSON:\n${structuredJson}`,
  ];
  if (retryHint) {
    lines.push(
      "CRITICAL: Previous output did not match the JSON schema. Output ONLY raw JSON matching the exact 4 keys.",
    );
  }
  return lines.join("\n");
}

async function callGeminiOnce(params: {
  promptText: string;
  apiKey: string;
  fetchFn: typeof fetch;
  timeoutMs: number;
}): Promise<AiSummary | null> {
  const endpoint = `${GEMINI_API_BASE}/models/${GEMINI_MODEL}:generateContent`;
  const response = await params.fetchFn(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": params.apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: params.promptText }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
        maxOutputTokens: 2048,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
    signal: AbortSignal.timeout(params.timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Gemini HTTP ${response.status}`);
  }

  const parsedBody = GeminiResponseSchema.safeParse(await response.json());
  if (!parsedBody.success) {
    return null;
  }

  const rawText = parsedBody.data.candidates[0]?.content.parts[0]?.text ?? "";
  return parseGeminiSummaryText(rawText);
}

export async function generateAiSummary(
  input: AiSummaryRequest,
  deps: GeminiSummaryDeps = {},
): Promise<AiSummaryResponse> {
  const apiKey = deps.apiKey ?? getServerEnv().GEMINI_API_KEY;
  if (!apiKey) {
    return { aiSummary: null, aiUnavailableReason: AI_UNAVAILABLE_MESSAGE };
  }

  const fetchFn = deps.fetchFn ?? fetch;
  const totalBudgetMs = deps.timeoutMs ?? GEMINI_TIMEOUT_MS;
  const deadline = Date.now() + totalBudgetMs;

  for (let attempt = 0; attempt < 2; attempt++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 100) {
      break;
    }

    const promptText = buildSummaryPrompt(input, attempt > 0);

    try {
      const summary = await callGeminiOnce({
        promptText,
        apiKey,
        fetchFn,
        timeoutMs: remainingMs,
      });
      if (summary) {
        return { aiSummary: summary };
      }
    } catch {
      return { aiSummary: null, aiUnavailableReason: AI_UNAVAILABLE_MESSAGE };
    }
  }

  return { aiSummary: null, aiUnavailableReason: AI_UNAVAILABLE_MESSAGE };
}
