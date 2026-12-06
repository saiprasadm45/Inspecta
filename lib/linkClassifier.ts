import {
  DEMO_CUE_WORDS,
  DEMO_HOST_SUFFIXES,
  DEMO_HOSTS,
  DOCS_HOSTS,
  DOCS_HOST_SUFFIXES,
  GITHUB_HOSTS,
  GITHUB_RESERVED_PATHS,
  LINKEDIN_HOSTS,
  OTHER_SOCIAL_HOSTS,
  PORTFOLIO_CUE_WORDS,
  PORTFOLIO_HOSTS,
  PORTFOLIO_HOST_SUFFIXES,
} from "@/lib/constants";
import type { ExtractionSource, LinkType } from "@/lib/types";

export type ExtractedLink = {
  id: string;
  url: string;
  rawUrl: string;
  host: string;
  linkType: LinkType;
  extractedFrom: ExtractionSource;
  needsConfirmation: boolean;
  anchorText?: string;
  contextText?: string;
};

export type NormalizedTarget = {
  url: string;
  host: string;
  dedupKey: string;
  isEmail: boolean;
};

const EMAIL_EXACT_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function stripTrailingPunctuation(raw: string): string {
  let value = raw.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "").trim();
  while (value.length > 0) {
    const last = value[value.length - 1];
    if (",.;:!?'\">]".includes(last)) {
      value = value.slice(0, -1);
      continue;
    }
    if (last === ")") {
      const opens = (value.match(/\(/g) ?? []).length;
      const closes = (value.match(/\)/g) ?? []).length;
      if (closes > opens) {
        value = value.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return value;
}

export function normalizeTarget(raw: string): NormalizedTarget | null {
  const cleaned = stripTrailingPunctuation(raw);
  if (!cleaned) {
    return null;
  }

  if (cleaned.toLowerCase().startsWith("mailto:")) {
    const email = cleaned.slice("mailto:".length).trim().toLowerCase();
    if (!EMAIL_EXACT_RE.test(email)) {
      return null;
    }
    const host = email.split("@")[1] ?? "";
    return {
      url: `mailto:${email}`,
      host,
      dedupKey: `mailto:${email}`,
      isEmail: true,
    };
  }

  if (EMAIL_EXACT_RE.test(cleaned)) {
    const email = cleaned.toLowerCase();
    const host = email.split("@")[1] ?? "";
    return {
      url: `mailto:${email}`,
      host,
      dedupKey: `mailto:${email}`,
      isEmail: true,
    };
  }

  // Reject explicit non-http(s) schemes (PRD E9: javascript:, data:, file:, etc.).
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(cleaned);
  if (schemeMatch && !/^https?$/i.test(schemeMatch[1])) {
    return null;
  }

  const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  if (!parsed.hostname) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.replace(/\/+$/, "");
  const port = parsed.port ? `:${parsed.port}` : "";
  const normalizedUrl = `${parsed.protocol}//${host}${port}${pathname}${parsed.search}`;

  return {
    url: normalizedUrl,
    host,
    dedupKey: normalizedUrl.toLowerCase(),
    isEmail: false,
  };
}

function hasHostSuffix(host: string, suffixes: readonly string[]): boolean {
  return suffixes.some((suffix) => host.endsWith(suffix));
}

export function classifyLink(
  normalizedUrl: string,
  meta?: { anchorText?: string; contextText?: string },
): LinkType {
  if (normalizedUrl.toLowerCase().startsWith("mailto:")) {
    return "EMAIL";
  }

  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    return "UNKNOWN";
  }

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (LINKEDIN_HOSTS.has(host) || host.endsWith(".linkedin.com")) {
    return "LINKEDIN";
  }

  if (GITHUB_HOSTS.has(host)) {
    if (segments.length >= 2 && !GITHUB_RESERVED_PATHS.has(segments[0].toLowerCase())) {
      return "GITHUB_REPO";
    }
    return "OTHER_SOCIAL";
  }

  if (
    DOCS_HOSTS.has(host) ||
    hasHostSuffix(host, DOCS_HOST_SUFFIXES) ||
    parsed.pathname.toLowerCase().endsWith(".pdf")
  ) {
    return "DOCS";
  }

  if (OTHER_SOCIAL_HOSTS.has(host)) {
    return "OTHER_SOCIAL";
  }

  if (host.endsWith(".github.io")) {
    return segments.length >= 1 ? "LIVE_DEMO" : "PORTFOLIO";
  }

  if (
    DEMO_HOSTS.has(host) ||
    hasHostSuffix(host, DEMO_HOST_SUFFIXES) ||
    (host === "huggingface.co" && segments[0] === "spaces")
  ) {
    return "LIVE_DEMO";
  }

  if (PORTFOLIO_HOSTS.has(host) || hasHostSuffix(host, PORTFOLIO_HOST_SUFFIXES)) {
    return "PORTFOLIO";
  }

  const cueSource = `${meta?.anchorText ?? ""} ${meta?.contextText ?? ""}`;
  if (DEMO_CUE_WORDS.test(cueSource)) {
    return "LIVE_DEMO";
  }
  if (PORTFOLIO_CUE_WORDS.test(cueSource) || segments.length === 0) {
    return "PORTFOLIO";
  }

  return "UNKNOWN";
}

export function dedupeExtractedLinks(items: ExtractedLink[]): ExtractedLink[] {
  const byKey = new Map<string, ExtractedLink>();

  for (const item of items) {
    const normalized = normalizeTarget(item.url);
    if (!normalized) {
      continue;
    }

    const existing = byKey.get(normalized.dedupKey);
    if (!existing) {
      byKey.set(normalized.dedupKey, {
        ...item,
        url: normalized.url,
        host: normalized.host,
      });
      continue;
    }

    // Annotation links are deterministic in PDFs; prefer them over fallback regex hits.
    const keepIncoming =
      existing.extractedFrom !== "annotation" && item.extractedFrom === "annotation";
    const primary = keepIncoming ? item : existing;
    const secondary = keepIncoming ? existing : item;

    byKey.set(normalized.dedupKey, {
      ...primary,
      url: normalized.url,
      host: normalized.host,
      anchorText: primary.anchorText || secondary.anchorText,
      contextText: primary.contextText || secondary.contextText,
      needsConfirmation: primary.extractedFrom !== "annotation",
    });
  }

  return Array.from(byKey.values());
}
