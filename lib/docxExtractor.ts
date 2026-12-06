import mammoth from "mammoth";
import {
  DOCX_MAGIC_BYTES,
  EXTRACTION_ERRORS,
  PDF_MAGIC_PREFIX,
} from "@/lib/constants";
import {
  classifyLink,
  normalizeTarget,
  type ExtractedLink,
} from "@/lib/linkClassifier";
import { finalizeExtractedLinks, resolveContextForAnchor } from "@/lib/urlExtractor";

export type DocxErrorCode = "EMPTY_FILE" | "NOT_A_DOCX" | "CORRUPTED_DOCX";

export class DocxExtractionError extends Error {
  readonly code: DocxErrorCode;

  constructor(code: DocxErrorCode, message: string) {
    super(message);
    this.name = "DocxExtractionError";
    this.code = code;
  }
}

export type DocxExtractionResult = {
  text: string;
  links: ExtractedLink[];
  truncatedLinkCount: number;
};

const ANCHOR_TAG_RE = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;

function hasDocxZipHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < DOCX_MAGIC_BYTES.length) {
    return false;
  }
  return DOCX_MAGIC_BYTES.every((byte, idx) => bytes[idx] === byte);
}

function isPdfBytes(bytes: Uint8Array): boolean {
  const header = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return header.includes(PDF_MAGIC_PREFIX);
}

function decodeBasicHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function extractHtmlAnchorLinks(html: string, fullText: string): ExtractedLink[] {
  const links: ExtractedLink[] = [];
  let counter = 0;

  for (const match of html.matchAll(ANCHOR_TAG_RE)) {
    const rawHref = decodeBasicHtmlEntities((match[1] ?? match[2] ?? "").trim());
    if (!rawHref || rawHref.startsWith("#")) {
      continue;
    }

    const target = normalizeTarget(rawHref);
    if (!target) {
      continue;
    }

    const rawAnchor = decodeBasicHtmlEntities(match[3].replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
    const anchorText = rawAnchor.length > 0 ? rawAnchor : undefined;
    const contextText = resolveContextForAnchor(fullText, anchorText);

    counter += 1;
    links.push({
      id: `annotation-${counter}`,
      url: target.url,
      rawUrl: rawHref,
      host: target.host,
      linkType: classifyLink(target.url, { anchorText, contextText }),
      extractedFrom: "annotation",
      needsConfirmation: false,
      anchorText,
      contextText,
    });
  }

  return links;
}

export async function extractFromDocx(
  input: Uint8Array | ArrayBuffer,
): Promise<DocxExtractionResult> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength === 0) {
    throw new DocxExtractionError("EMPTY_FILE", EXTRACTION_ERRORS.EMPTY_FILE);
  }
  if (isPdfBytes(bytes)) {
    throw new DocxExtractionError("NOT_A_DOCX", EXTRACTION_ERRORS.RENAMED_PDF_AS_DOCX);
  }
  if (!hasDocxZipHeader(bytes)) {
    throw new DocxExtractionError("NOT_A_DOCX", EXTRACTION_ERRORS.NOT_A_DOCX);
  }

  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  let rawTextResult: { value: string };
  let htmlResult: { value: string };
  try {
    [rawTextResult, htmlResult] = await Promise.all([
      mammoth.extractRawText({ buffer }),
      mammoth.convertToHtml({ buffer }),
    ]);
  } catch {
    throw new DocxExtractionError("CORRUPTED_DOCX", EXTRACTION_ERRORS.CORRUPTED_DOCX);
  }

  const fullText = rawTextResult.value
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const annotationLinks = extractHtmlAnchorLinks(htmlResult.value, fullText);
  const { links, truncatedLinkCount } = finalizeExtractedLinks(annotationLinks, fullText);

  return {
    text: fullText,
    links,
    truncatedLinkCount,
  };
}
