import { z } from "zod";

/** PRD FR-4 link classifications. */
export const LINK_TYPES = [
  "EMAIL",
  "GITHUB_REPO",
  "LIVE_DEMO",
  "PORTFOLIO",
  "LINKEDIN",
  "OTHER_SOCIAL",
  "DOCS",
  "UNKNOWN",
] as const;

export const LinkTypeSchema = z.enum(LINK_TYPES);
export type LinkType = z.infer<typeof LinkTypeSchema>;

/** PRD FR-10 verdict state machine (exactly 5 states). */
export const VERDICTS = [
  "HEALTHY",
  "WARNING",
  "DEAD",
  "BOT_PROTECTED",
  "UNVERIFIED",
] as const;

export const VerdictSchema = z.enum(VERDICTS);
export const VerdictEnum = VerdictSchema.enum;
export type Verdict = z.infer<typeof VerdictSchema>;

export const ExtractionSourceSchema = z.enum(["annotation", "regex", "user"]);
export type ExtractionSource = z.infer<typeof ExtractionSourceSchema>;

export const GitHubRepoMetaSchema = z.object({
  fullName: z.string().min(1),
  archived: z.boolean(),
  hasReadme: z.boolean(),
  pushedAt: z.string().nullable(),
  primaryLanguage: z.string().nullable(),
  languages: z.record(z.string(), z.number().nonnegative()),
  sizeKb: z.number().nonnegative(),
  renamedTo: z.string().min(1).optional(),
});
export type GitHubRepoMeta = z.infer<typeof GitHubRepoMetaSchema>;

export const CheckResultSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  rawUrl: z.string().min(1).optional(),
  host: z.string().min(1),
  linkType: LinkTypeSchema,
  verdict: VerdictSchema,
  reason: z.string().min(1),
  latencyMs: z.number().nonnegative(),
  // 999 is used by LinkedIn anti-bot responses (PRD FR-12).
  httpStatus: z.number().int().min(100).max(999).optional(),
  finalUrl: z.string().min(1).optional(),
  cached: z.boolean().optional(),
  extractedFrom: ExtractionSourceSchema.optional(),
  needsConfirmation: z.boolean().optional(),
  anchorText: z.string().optional(),
  contextText: z.string().optional(),
  emailSuggestion: z.string().optional(),
  repoMeta: GitHubRepoMetaSchema.optional(),
  htmlSnippet: z.string().optional(),
});
export type CheckResult = z.infer<typeof CheckResultSchema>;

export const ClaimMatchSchema = z.object({
  repoUrl: z.string().min(1),
  status: z.enum(["MATCH", "MISMATCH"]),
  claimedTech: z.array(z.string()),
  repoLanguages: z.record(z.string(), z.number().nonnegative()),
  message: z.string().min(1),
});
export type ClaimMatch = z.infer<typeof ClaimMatchSchema>;

/** PRD FR-25 bounded Gemini summary contract. */
export const AiSummarySchema = z.object({
  summary_en: z.string().min(1),
  recruiter_view: z.string().min(1),
  prioritized_fixes: z.array(z.string().min(1)).max(5),
  overall_tone: z.string().min(1),
});
export type AiSummary = z.infer<typeof AiSummarySchema>;

export const ScanSummaryCountsSchema = z.object({
  total: z.number().int().nonnegative(),
  healthy: z.number().int().nonnegative(),
  warning: z.number().int().nonnegative(),
  dead: z.number().int().nonnegative(),
  botProtected: z.number().int().nonnegative(),
  unverified: z.number().int().nonnegative(),
});
export type ScanSummaryCounts = z.infer<typeof ScanSummaryCountsSchema>;

export const ScanResultSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  fileType: z.enum(["pdf", "docx"]),
  scannedAt: z.string().min(1),
  proofScore: z.number().min(0).max(100),
  checks: z.array(CheckResultSchema),
  summaryCounts: ScanSummaryCountsSchema,
  claimMatches: z.array(ClaimMatchSchema),
  aiSummary: AiSummarySchema.nullable(),
  aiUnavailableReason: z.string().optional(),
  truncatedLinkCount: z.number().int().nonnegative().optional(),
  extractedText: z.string().optional(),
});
export type ScanResult = z.infer<typeof ScanResultSchema>;
