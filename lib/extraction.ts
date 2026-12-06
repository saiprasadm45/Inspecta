import { getDocumentProxy } from "unpdf";
import {
  EXTRACTION_ERRORS,
  MAX_EXTRACTED_LINKS,
  MAX_PDF_PAGES,
  PDF_MAGIC_PREFIX,
} from "@/lib/constants";
import {
  classifyLink,
  dedupeExtractedLinks,
  normalizeTarget,
  type ExtractedLink,
} from "@/lib/linkClassifier";
import { buildContextSnippet, extractLinksFromText } from "@/lib/urlExtractor";

export { classifyLink, dedupeExtractedLinks, normalizeTarget, type ExtractedLink } from "@/lib/linkClassifier";
export { extractLinksFromText, normalizeTextForExtraction } from "@/lib/urlExtractor";

export type PdfErrorCode =
  | "EMPTY_FILE"
  | "NOT_A_PDF"
  | "PASSWORD_PROTECTED"
  | "CORRUPTED_PDF"
  | "TOO_MANY_PAGES";

export class PdfExtractionError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = "PdfExtractionError";
    this.code = code;
  }
}

export type PdfExtractionResult = {
  pageCount: number;
  text: string;
  links: ExtractedLink[];
  truncatedLinkCount: number;
};

type PdfTextItem = {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL?: boolean;
};

type PdfAnnotation = {
  subtype?: string;
  url?: string;
  rect?: number[];
};

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  const header = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return header.includes(PDF_MAGIC_PREFIX);
}

function isTextItem(item: unknown): item is PdfTextItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "str" in item &&
    typeof (item as PdfTextItem).str === "string" &&
    Array.isArray((item as PdfTextItem).transform)
  );
}

function findAnchorText(items: PdfTextItem[], rect?: number[]): string | undefined {
  if (!rect || rect.length < 4) {
    return undefined;
  }
  const minX = Math.min(rect[0], rect[2]) - 2;
  const maxX = Math.max(rect[0], rect[2]) + 2;
  const minY = Math.min(rect[1], rect[3]) - 2;
  const maxY = Math.max(rect[1], rect[3]) + 2;

  const matched = items.filter((item) => {
    const tx = item.transform[4] ?? 0;
    const ty = item.transform[5] ?? 0;
    const width = Math.max(item.width || 0, 1);
    const height = Math.max(
      item.height || Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0) || 10,
      4,
    );
    return tx + width >= minX && tx <= maxX && ty + height >= minY && ty - height * 0.25 <= maxY;
  });

  const joined = matched.map((item) => item.str).join(" ").replace(/\s+/g, " ").trim();
  return joined.length > 0 ? joined : undefined;
}

function resolveAnnotationContext(pageText: string, anchorText?: string): string | undefined {
  if (!anchorText) {
    return undefined;
  }
  const idx = pageText.toLowerCase().indexOf(anchorText.toLowerCase());
  if (idx === -1) {
    return anchorText;
  }
  return buildContextSnippet(pageText, idx, idx + anchorText.length);
}

function classifyPdfLoadError(error: unknown): PdfExtractionError {
  if (error instanceof PdfExtractionError) {
    return error;
  }
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "PasswordException" || /password|encrypt/i.test(message)) {
    return new PdfExtractionError("PASSWORD_PROTECTED", EXTRACTION_ERRORS.PASSWORD_PROTECTED);
  }
  return new PdfExtractionError("CORRUPTED_PDF", EXTRACTION_ERRORS.CORRUPTED_PDF);
}

export async function extractFromPdf(input: Uint8Array | ArrayBuffer): Promise<PdfExtractionResult> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength === 0) {
    throw new PdfExtractionError("EMPTY_FILE", EXTRACTION_ERRORS.EMPTY_FILE);
  }
  if (!hasPdfMagicHeader(bytes)) {
    throw new PdfExtractionError("NOT_A_PDF", EXTRACTION_ERRORS.NOT_A_PDF);
  }

  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(bytes);
  } catch (error) {
    throw classifyPdfLoadError(error);
  }

  try {
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new PdfExtractionError("TOO_MANY_PAGES", EXTRACTION_ERRORS.TOO_MANY_PAGES);
    }

    const pageTexts: string[] = [];
    const annotationLinks: ExtractedLink[] = [];
    let annCounter = 0;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const [textContent, annotations] = await Promise.all([
        page.getTextContent(),
        page.getAnnotations(),
      ]);

      const textItems = (textContent.items as unknown[]).filter(isTextItem);
      const rawPageText = textItems
        .map((item) => item.str + (item.hasEOL ? "\n" : ""))
        .join("");
      const normalizedPageText = rawPageText
        .replace(/[^\S\n]+/g, " ")
        .replace(/ ?\n ?/g, "\n");
      pageTexts.push(normalizedPageText);

      for (const rawAnn of annotations as PdfAnnotation[]) {
        if (rawAnn.subtype !== "Link" || typeof rawAnn.url !== "string") {
          continue;
        }
        const target = normalizeTarget(rawAnn.url);
        if (!target) {
          continue;
        }
        const anchorText = findAnchorText(textItems, rawAnn.rect);
        const contextText = resolveAnnotationContext(normalizedPageText, anchorText);
        annCounter += 1;
        annotationLinks.push({
          id: `annotation-${annCounter}`,
          url: target.url,
          rawUrl: rawAnn.url.trim(),
          host: target.host,
          linkType: classifyLink(target.url, { anchorText, contextText }),
          extractedFrom: "annotation",
          needsConfirmation: false,
          anchorText,
          contextText,
        });
      }
    }

    const fullText = pageTexts.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    const regexLinks = extractLinksFromText(fullText, "regex");
    const deduped = dedupeExtractedLinks([...annotationLinks, ...regexLinks]);
    const capped = deduped.slice(0, MAX_EXTRACTED_LINKS);

    return {
      pageCount: pdf.numPages,
      text: fullText,
      links: capped,
      truncatedLinkCount: Math.max(0, deduped.length - capped.length),
    };
  } catch (error) {
    throw classifyPdfLoadError(error);
  } finally {
    await pdf.loadingTask.destroy();
  }
}
