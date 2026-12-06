import { z } from "zod";
import { AiSummarySchema } from "@/lib/types";

export const PartialAiSummarySchema = z.object({
  summary_en: z.string().optional(),
  recruiter_view: z.string().optional(),
  prioritized_fixes: z.array(z.string()).max(5).optional(),
  overall_tone: z.string().optional(),
});

export type PartialAiSummary = z.infer<typeof PartialAiSummarySchema>;

export const SummaryStreamEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("chunk"),
    partial: PartialAiSummarySchema,
  }),
  z.object({
    type: z.literal("done"),
    aiSummary: AiSummarySchema,
  }),
  z.object({
    type: z.literal("unavailable"),
    aiUnavailableReason: z.string().min(1),
  }),
]);

export type SummaryStreamEvent = z.infer<typeof SummaryStreamEventSchema>;
