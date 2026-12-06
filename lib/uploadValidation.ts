import { z } from "zod";
import {
  ALLOWED_RESUME_EXTENSIONS,
  ALLOWED_RESUME_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  UPLOAD_ERRORS,
} from "@/lib/constants";
import { normalizeTarget } from "@/lib/linkClassifier";
import { ExtractionSourceSchema, LinkTypeSchema } from "@/lib/types";

export type ResumeFileKind = "pdf" | "docx";

export function getResumeFileExtension(fileName: string): ResumeFileKind | null {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(ALLOWED_RESUME_EXTENSIONS[0])) {
    return "pdf";
  }
  if (lower.endsWith(ALLOWED_RESUME_EXTENSIONS[1])) {
    return "docx";
  }
  return null;
}

export const UploadFileSchema = z
  .object({
    name: z.string().min(1, UPLOAD_ERRORS.REQUIRED),
    size: z
      .number()
      .positive(UPLOAD_ERRORS.EMPTY_FILE)
      .max(MAX_FILE_SIZE_BYTES, UPLOAD_ERRORS.TOO_LARGE),
    type: z.string(),
  })
  .superRefine((file, ctx) => {
    const ext = getResumeFileExtension(file.name);
    const hasValidMime = file.type === "" || ALLOWED_RESUME_MIME_TYPES.has(file.type);
    if (!ext || (!hasValidMime && !ext)) {
      ctx.addIssue({
        code: "custom",
        message: UPLOAD_ERRORS.UNSUPPORTED_TYPE,
      });
    }
  });

export const UploadFormSchema = z.object({
  file: z
    .custom<File | undefined>(
      (val) => typeof File !== "undefined" ? val instanceof File : Boolean(val && typeof val === "object" && "name" in val && "size" in val),
      UPLOAD_ERRORS.REQUIRED,
    )
    .superRefine((file, ctx) => {
      if (!file) {
        return;
      }
      const parsed = UploadFileSchema.safeParse({
        name: file.name,
        size: file.size,
        type: file.type ?? "",
      });
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue({ code: "custom", message: issue.message });
        }
        return;
      }
      // Reject mismatched browser-reported MIME when present (e.g., image/png renamed .pdf).
      if (file.type && !ALLOWED_RESUME_MIME_TYPES.has(file.type)) {
        ctx.addIssue({
          code: "custom",
          message: UPLOAD_ERRORS.UNSUPPORTED_TYPE,
        });
      }
    }),
});

export type UploadFormValues = z.infer<typeof UploadFormSchema>;

export const ExtractedLinkDtoSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  rawUrl: z.string().min(1),
  host: z.string().min(1),
  linkType: LinkTypeSchema,
  extractedFrom: ExtractionSourceSchema,
  needsConfirmation: z.boolean(),
  anchorText: z.string().optional(),
  contextText: z.string().optional(),
});

export const ExtractApiResponseSchema = z.object({
  fileName: z.string().min(1),
  fileType: z.enum(["pdf", "docx"]),
  pageCount: z.number().int().positive().optional(),
  text: z.string(),
  links: z.array(ExtractedLinkDtoSchema),
  truncatedLinkCount: z.number().int().nonnegative(),
});

export type ExtractApiResponse = z.infer<typeof ExtractApiResponseSchema>;

export function validateResumeFile(
  file: { name: string; size: number; type?: string } | null | undefined,
): { ok: true; fileType: ResumeFileKind } | { ok: false; error: string } {
  if (!file) {
    return { ok: false, error: UPLOAD_ERRORS.REQUIRED };
  }

  const parsed = UploadFileSchema.safeParse({
    name: file.name,
    size: file.size,
    type: file.type ?? "",
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? UPLOAD_ERRORS.UNSUPPORTED_TYPE,
    };
  }

  const mime = file.type ?? "";
  if (mime && !ALLOWED_RESUME_MIME_TYPES.has(mime)) {
    return { ok: false, error: UPLOAD_ERRORS.UNSUPPORTED_TYPE };
  }

  const ext = getResumeFileExtension(file.name);
  if (!ext) {
    return { ok: false, error: UPLOAD_ERRORS.UNSUPPORTED_TYPE };
  }

  return { ok: true, fileType: ext };
}

export function validateEditableLinkInput(rawUrl: string): string | null {
  const normalized = normalizeTarget(rawUrl);
  return normalized ? normalized.url : null;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB"] as const;
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${idx === 0 ? value : value.toFixed(1)} ${units[idx]}`;
}
