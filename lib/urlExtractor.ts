import {
  CONTEXT_WINDOW_CHARS,
  MAX_EXTRACTED_LINKS,
  TECH_TOKEN_FALSE_POSITIVES,
} from "@/lib/constants";
import {
  classifyLink,
  dedupeExtractedLinks,
  normalizeTarget,
  type ExtractedLink,
} from "@/lib/linkClassifier";
import type { ExtractionSource } from "@/lib/types";

const OBFUSCATED_BRACKET_EMAIL_RE =
  /\b([a-zA-Z0-9._%+-]+)\s*(?:\[\s*at\s*\]|\(\s*at\s*\))\s*([a-zA-Z0-9-]+(?:\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\bdot\b|\.)\s*[a-zA-Z0-9-]+)+)\b/gi;

const OBFUSCATED_WORD_EMAIL_RE =
  /\b([a-zA-Z0-9._%+-]+)\s+\bat\b\s+([a-zA-Z0-9-]+(?:\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\bdot\b)\s*[a-zA-Z0-9-]+|\.[a-zA-Z0-9-]+)+)\b/gi;

const SPACED_AT_EMAIL_RE =
  /\b([a-zA-Z0-9._%+-]+)\s+@\s+([a-zA-Z0-9-]+(?:\s*\.\s*[a-zA-Z0-9-]+)+)\b/g;

const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
const SCHEME_URL_RE = /\b(?:https?|mailto):[^\s<>"'`]+/gi;
const BARE_URL_RE =
  /(?<![@\w.-])\b(?:www\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+|(?:github\.com|linkedin\.com|gitlab\.com|bitbucket\.org|medium\.com|dev\.to|leetcode\.com|kaggle\.com|behance\.net|dribbble\.com|x\.com|twitter\.com)\/[^\s<>"'`]+|[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.(?:vercel\.app|netlify\.app|herokuapp\.com|onrender\.com|railway\.app|fly\.dev|pages\.dev|github\.io|notion\.site|carrd\.co|read\.cv|bento\.me|linktr\.ee)(?:\/[^\s<>"'`]*)?)(?![\w@])/gi;

const WRAPPED_URL_RE =
  /((?:https?:\/\/|www\.)[^\s]*?[\/\-_?&=#~:])\r?\n[ \t]*(?!(?:https?:\/\/|mailto:|[A-Za-z][A-Za-z0-9_-]{0,24}:(?:\s|$)|(?:Experience|Education|Projects|Skills|Summary|Objective|Certifications|Awards|Contact|Publications|References)\b))([A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+)/g;

const WRAPPED_DOT_URL_RE =
  /((?:https?:\/\/|www\.)[^\s]*?\.)\r?\n[ \t]*([a-z0-9][a-z0-9._~:/?#[\]@!$&'()*+,;=%-]*)/g;

const WRAPPED_KNOWN_HOST_RE =
  /\b([a-z0-9-]+(?:\.[a-z0-9-]+)*\.)\r?\n[ \t]*((?:vercel\.app|netlify\.app|herokuapp\.com|onrender\.com|railway\.app|fly\.dev|pages\.dev|github\.io|notion\.site|carrd\.co|read\.cv|bento\.me|linktr\.ee)(?:\/[^\s<>"'`]*)?)/gi;

function deobfuscateEmails(text: string): string {
  const cleanDomain = (rawDomain: string) =>
    rawDomain
      .replace(/\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\bdot\b)\s*/gi, ".")
      .replace(/\s*\.\s*/g, ".");

  return text
    .replace(OBFUSCATED_BRACKET_EMAIL_RE, (_, local: string, dom: string) => {
      return `${local}@${cleanDomain(dom)}`;
    })
    .replace(OBFUSCATED_WORD_EMAIL_RE, (_, local: string, dom: string) => {
      const normalized = cleanDomain(dom);
      return /\.[a-z]{2,}$/i.test(normalized) ? `${local}@${normalized}` : `${local} at ${dom}`;
    })
    .replace(SPACED_AT_EMAIL_RE, (_, local: string, dom: string) => {
      return `${local}@${cleanDomain(dom)}`;
    });
}

export function normalizeTextForExtraction(rawText: string): string {
  let text = rawText
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/\r\n?/g, "\n");
  text = text.replace(/\b(https?):\s*\/\/\s*/gi, "$1://");

  // Rejoin multi-line wrapped URLs (common in Canva/multi-column PDFs).
  for (let pass = 0; pass < 5; pass++) {
    const next = text
      .replace(WRAPPED_URL_RE, "$1$2")
      .replace(WRAPPED_DOT_URL_RE, "$1$2")
      .replace(WRAPPED_KNOWN_HOST_RE, "$1$2");
    if (next === text) {
      break;
    }
    text = next;
  }

  return deobfuscateEmails(text);
}

export function buildContextSnippet(text: string, start: number, end: number): string {
  const half = Math.floor(CONTEXT_WINDOW_CHARS / 2);
  const sliceStart = Math.max(0, start - half);
  const sliceEnd = Math.min(text.length, end + half);
  return text.slice(sliceStart, sliceEnd).replace(/\s+/g, " ").trim();
}

export function extractLinksFromText(
  rawText: string,
  extractedFrom: ExtractionSource = "regex",
): ExtractedLink[] {
  const normalizedText = normalizeTextForExtraction(rawText);
  const found: ExtractedLink[] = [];
  let counter = 0;

  const pushMatch = (raw: string, start: number, end: number) => {
    const target = normalizeTarget(raw);
    if (!target) {
      return;
    }
    if (!target.isEmail && TECH_TOKEN_FALSE_POSITIVES.has(target.host)) {
      return;
    }
    const contextText = buildContextSnippet(normalizedText, start, end);
    counter += 1;
    found.push({
      id: `${extractedFrom}-${counter}`,
      url: target.url,
      rawUrl: raw.trim(),
      host: target.host,
      linkType: classifyLink(target.url, { contextText }),
      extractedFrom,
      needsConfirmation: extractedFrom !== "annotation",
      contextText,
    });
  };

  // Mask matched spans (scheme URLs -> emails -> bare URLs) to avoid partial re-matches.
  let maskedText = normalizedText;

  for (const match of maskedText.matchAll(SCHEME_URL_RE)) {
    const idx = match.index ?? 0;
    pushMatch(match[0], idx, idx + match[0].length);
    maskedText =
      maskedText.slice(0, idx) +
      " ".repeat(match[0].length) +
      maskedText.slice(idx + match[0].length);
  }

  for (const match of maskedText.matchAll(EMAIL_RE)) {
    const idx = match.index ?? 0;
    pushMatch(match[0], idx, idx + match[0].length);
    maskedText =
      maskedText.slice(0, idx) +
      " ".repeat(match[0].length) +
      maskedText.slice(idx + match[0].length);
  }

  for (const match of maskedText.matchAll(BARE_URL_RE)) {
    const idx = match.index ?? 0;
    pushMatch(match[0], idx, idx + match[0].length);
  }

  return dedupeExtractedLinks(found);
}

export function resolveContextForAnchor(
  fullText: string,
  anchorText?: string,
): string | undefined {
  if (!anchorText) {
    return undefined;
  }
  const idx = fullText.toLowerCase().indexOf(anchorText.toLowerCase());
  if (idx === -1) {
    return anchorText;
  }
  return buildContextSnippet(fullText, idx, idx + anchorText.length);
}

export function finalizeExtractedLinks(
  annotationLinks: ExtractedLink[],
  fullText: string,
): { links: ExtractedLink[]; truncatedLinkCount: number } {
  const regexLinks = extractLinksFromText(fullText, "regex");
  const deduped = dedupeExtractedLinks([...annotationLinks, ...regexLinks]);
  const capped = deduped.slice(0, MAX_EXTRACTED_LINKS);

  return {
    links: capped,
    truncatedLinkCount: Math.max(0, deduped.length - capped.length),
  };
}
