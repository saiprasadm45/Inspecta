import { describe, expect, it } from "vitest";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { assessDocumentRelevance } from "@/lib/resumeRelevance";

function makeLink(linkType: ExtractedLink["linkType"], url = "https://example.com"): ExtractedLink {
  return {
    id: `id-${linkType}`,
    url,
    rawUrl: url,
    host: "example.com",
    linkType,
    extractedFrom: "regex",
    needsConfirmation: false,
  };
}

describe("assessDocumentRelevance", () => {
  it("reports image/blank guidance when text is sparse and no links exist", () => {
    const result = assessDocumentRelevance("   ", []);
    expect(result.emptyLinksReason).toContain("scanned image PDF");
  });

  it("reports non-resume guidance when document text has no resume cues or links", () => {
    const result = assessDocumentRelevance(
      "Invoice #1042 for office supplies purchased in March. Total amount due upon receipt.",
      [],
    );
    expect(result.hasResumeTextCues).toBe(false);
    expect(result.emptyLinksReason).toContain("does not appear to be a resume");
  });

  it("warns when a non-resume PDF only contains unrelated web links", () => {
    const result = assessDocumentRelevance(
      "Municipal water tariff schedule and compliance notice. See https://example.org/regulations for details.",
      [makeLink("UNKNOWN", "https://example.org/regulations")],
    );
    expect(result.nonResumeWarning).toContain("doesn't look like a resume");
  });

  it("produces no warning for a normal resume with GitHub, demo, or email links", () => {
    const result = assessDocumentRelevance(
      "Alex Rivera — Software Engineer. Experience with TypeScript and Next.js.",
      [makeLink("GITHUB_REPO", "https://github.com/alex/app")],
    );
    expect(result.nonResumeWarning).toBeNull();
  });
});
