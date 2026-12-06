import { z } from "zod";
import { MAX_EXTRACTED_LINKS } from "@/lib/constants";
import { CheckResultSchema, ScanResultSchema } from "@/lib/types";
import { ExtractedLinkDtoSchema } from "@/lib/uploadValidation";

export const ScanRequestSchema = z.object({
  fileName: z.string().min(1),
  fileType: z.enum(["pdf", "docx"]),
  links: z.array(ExtractedLinkDtoSchema).min(1).max(MAX_EXTRACTED_LINKS),
  extractedText: z.string().optional(),
});

export type ScanRequest = z.infer<typeof ScanRequestSchema>;

export const ScanStreamEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("check"),
    result: CheckResultSchema,
    completed: z.number().int().nonnegative(),
    total: z.number().int().positive(),
    proofScore: z.number().min(0).max(100),
  }),
  z.object({
    type: z.literal("done"),
    scanResult: ScanResultSchema,
  }),
  z.object({
    type: z.literal("error"),
    message: z.string().min(1),
  }),
]);

export type ScanStreamEvent = z.infer<typeof ScanStreamEventSchema>;
