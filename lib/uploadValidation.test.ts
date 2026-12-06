import { describe, expect, it } from "vitest";
import { MAX_FILE_SIZE_BYTES, UPLOAD_ERRORS } from "@/lib/constants";
import {
  formatBytes,
  validateEditableLinkInput,
  validateResumeFile,
} from "@/lib/uploadValidation";

describe("validateResumeFile", () => {
  it("accepts valid PDF and DOCX metadata within size limit", () => {
    expect(
      validateResumeFile({ name: "resume.pdf", size: 120_000, type: "application/pdf" }),
    ).toEqual({ ok: true, fileType: "pdf" });

    expect(
      validateResumeFile({
        name: "cv.DOCX",
        size: 80_000,
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    ).toEqual({ ok: true, fileType: "docx" });

    // Some browsers omit MIME type on drag-and-drop; extension must still pass.
    expect(validateResumeFile({ name: "resume.docx", size: 1024, type: "" })).toEqual({
      ok: true,
      fileType: "docx",
    });
  });

  it("rejects missing, empty, oversized, and unsupported files with friendly errors", () => {
    expect(validateResumeFile(null)).toEqual({ ok: false, error: UPLOAD_ERRORS.REQUIRED });
    expect(validateResumeFile({ name: "resume.pdf", size: 0, type: "application/pdf" })).toEqual({
      ok: false,
      error: UPLOAD_ERRORS.EMPTY_FILE,
    });
    expect(
      validateResumeFile({
        name: "huge.pdf",
        size: MAX_FILE_SIZE_BYTES + 1,
        type: "application/pdf",
      }),
    ).toEqual({
      ok: false,
      error: UPLOAD_ERRORS.TOO_LARGE,
    });
    expect(
      validateResumeFile({ name: "photo.png", size: 2048, type: "image/png" }),
    ).toEqual({
      ok: false,
      error: UPLOAD_ERRORS.UNSUPPORTED_TYPE,
    });
    expect(
      validateResumeFile({ name: "fake.pdf", size: 2048, type: "image/png" }),
    ).toEqual({
      ok: false,
      error: UPLOAD_ERRORS.UNSUPPORTED_TYPE,
    });
  });
});

describe("uploadValidation helpers", () => {
  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.0 MB");
  });

  it("validates and normalizes edited links while rejecting unsafe schemes", () => {
    expect(validateEditableLinkInput("https://GitHub.com/alice/repo/")).toBe(
      "https://github.com/alice/repo",
    );
    expect(validateEditableLinkInput("alice@gmail.com")).toBe("mailto:alice@gmail.com");
    expect(validateEditableLinkInput("javascript:alert(1)")).toBeNull();
    expect(validateEditableLinkInput("   ")).toBeNull();
  });
});
