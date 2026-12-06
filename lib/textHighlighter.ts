import type { ExtractedLink } from "@/lib/linkClassifier";

export type TextSegment = {
  text: string;
  link?: ExtractedLink;
};

type MatchSpan = {
  start: number;
  end: number;
  link: ExtractedLink;
};

function candidatePatternsForLink(link: ExtractedLink): string[] {
  const candidates = new Set<string>();
  const add = (value: string | undefined) => {
    const trimmed = value?.trim();
    if (trimmed && trimmed.length >= 4) {
      candidates.add(trimmed);
    }
  };

  add(link.rawUrl);
  add(link.url);
  if (link.url.startsWith("mailto:")) {
    add(link.url.slice("mailto:".length));
  }
  if (link.url.startsWith("https://")) {
    add(link.url.slice("https://".length));
  }
  if (link.url.startsWith("http://")) {
    add(link.url.slice("http://".length));
  }
  add(link.anchorText);

  return Array.from(candidates).sort((a, b) => b.length - a.length);
}

/** Splits resume text into plain and link-highlighted spans without HTML injection. */
export function segmentResumeText(text: string, links: ExtractedLink[]): TextSegment[] {
  if (!text) {
    return [];
  }
  if (links.length === 0) {
    return [{ text }];
  }

  const lowerText = text.toLowerCase();
  const spans: MatchSpan[] = [];

  const overlaps = (start: number, end: number) =>
    spans.some((span) => start < span.end && end > span.start);

  for (const link of links) {
    const patterns = candidatePatternsForLink(link);
    for (const pattern of patterns) {
      const lowerPattern = pattern.toLowerCase();
      let searchFrom = 0;
      let matched = false;

      while (searchFrom < lowerText.length) {
        const idx = lowerText.indexOf(lowerPattern, searchFrom);
        if (idx === -1) {
          break;
        }
        const end = idx + pattern.length;
        if (!overlaps(idx, end)) {
          spans.push({ start: idx, end, link });
          matched = true;
        }
        searchFrom = end;
      }

      if (matched) {
        break;
      }
    }
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: text.slice(cursor, span.start) });
    }
    segments.push({ text: text.slice(span.start, span.end), link: span.link });
    cursor = span.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return segments;
}
