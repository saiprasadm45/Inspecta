import { EMAIL_TYPO_DOMAINS, VERDICT_REASONS } from "@/lib/constants";
import type { ExtractedLink } from "@/lib/linkClassifier";
import type { CheckResult } from "@/lib/types";

const LOCAL_PART_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}$/;
const DOMAIN_PART_RE =
  /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,24}$/;

export type EmailInspection = {
  email: string;
  validFormat: boolean;
  suggestedEmail?: string;
};

export function inspectEmailAddress(rawInput: string): EmailInspection {
  const email = rawInput.replace(/^mailto:/i, "").trim().toLowerCase();
  const parts = email.split("@");
  if (parts.length !== 2) {
    return { email, validFormat: false };
  }

  const [local, domain] = parts;
  if (
    !LOCAL_PART_RE.test(local) ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    domain.length > 253 ||
    !DOMAIN_PART_RE.test(domain)
  ) {
    return { email, validFormat: false };
  }

  const correctedDomain = EMAIL_TYPO_DOMAINS[domain];
  return {
    email,
    validFormat: true,
    suggestedEmail: correctedDomain ? `${local}@${correctedDomain}` : undefined,
  };
}

export function checkEmail(link: ExtractedLink): CheckResult {
  const inspection = inspectEmailAddress(link.url);

  if (!inspection.validFormat) {
    return {
      id: link.id,
      url: link.url,
      rawUrl: link.rawUrl,
      host: link.host,
      linkType: "EMAIL",
      verdict: "WARNING",
      reason: VERDICT_REASONS.EMAIL_INVALID,
      latencyMs: 0,
      extractedFrom: link.extractedFrom,
      needsConfirmation: link.needsConfirmation,
      anchorText: link.anchorText,
      contextText: link.contextText,
    };
  }

  if (inspection.suggestedEmail) {
    return {
      id: link.id,
      url: link.url,
      rawUrl: link.rawUrl,
      host: link.host,
      linkType: "EMAIL",
      verdict: "WARNING",
      reason: `Possible domain typo — did you mean ${inspection.suggestedEmail}?`,
      latencyMs: 0,
      emailSuggestion: inspection.suggestedEmail,
      extractedFrom: link.extractedFrom,
      needsConfirmation: link.needsConfirmation,
      anchorText: link.anchorText,
      contextText: link.contextText,
    };
  }

  return {
    id: link.id,
    url: link.url,
    rawUrl: link.rawUrl,
    host: link.host,
    linkType: "EMAIL",
    verdict: "HEALTHY",
    reason: VERDICT_REASONS.EMAIL_VALID,
    latencyMs: 0,
    extractedFrom: link.extractedFrom,
    needsConfirmation: link.needsConfirmation,
    anchorText: link.anchorText,
    contextText: link.contextText,
  };
}
