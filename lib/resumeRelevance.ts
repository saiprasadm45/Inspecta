import type { ExtractedLink } from "@/lib/linkClassifier";
import type { LinkType } from "@/lib/types";

const RESUME_TEXT_CUE_RE =
  /\b(experience|education|skills|projects|summary|work\s+history|employment|internship|curriculum\s+vitae|resume|github|linkedin|portfolio|software|engineer|developer|university|college|bachelor|master|b\.?tech|b\.?sc|m\.?sc|gpa|responsibilities|achievements|certifications)\b/i;

const RELEVANT_LINK_TYPES = new Set<LinkType>([
  "EMAIL",
  "GITHUB_REPO",
  "LIVE_DEMO",
  "PORTFOLIO",
  "LINKEDIN",
]);

export type DocumentRelevanceAssessment = {
  hasResumeTextCues: boolean;
  hasResumeRelevantLinks: boolean;
  emptyLinksReason: string;
  nonResumeWarning: string | null;
};

/** Evaluates whether extracted document text and links resemble a resume with verifiable proof links. */
export function assessDocumentRelevance(
  extractedText: string,
  links: ExtractedLink[],
): DocumentRelevanceAssessment {
  const trimmed = extractedText.trim();
  const hasResumeTextCues = RESUME_TEXT_CUE_RE.test(trimmed);
  const hasResumeRelevantLinks = links.some((link) => RELEVANT_LINK_TYPES.has(link.linkType));

  let emptyLinksReason = "No links found — add project or demo links to your resume and rescan.";
  if (links.length === 0) {
    if (trimmed.length < 40) {
      emptyLinksReason =
        "No selectable text or links were found in this file — it may be a scanned image PDF or blank document. Export a text-based PDF or DOCX with your links and try again.";
    } else if (!hasResumeTextCues) {
      emptyLinksReason =
        "This document does not appear to be a resume and contains no links to verify. Upload a PDF or DOCX resume containing project, demo, or contact links.";
    }
  }

  let nonResumeWarning: string | null = null;
  if (links.length > 0 && !hasResumeRelevantLinks) {
    nonResumeWarning = hasResumeTextCues
      ? "No GitHub, live demo, portfolio, LinkedIn, or email links were detected — only general web links were found. Double-check that you uploaded the right document before scanning."
      : "This file doesn't look like a resume and contains no GitHub, live demo, portfolio, LinkedIn, or email links. Double-check that you uploaded the right document, or review the extracted links below.";
  }

  return {
    hasResumeTextCues,
    hasResumeRelevantLinks,
    emptyLinksReason,
    nonResumeWarning,
  };
}
