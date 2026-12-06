import {
  BROKEN_HTML_MARKERS,
  EMPTY_ROOT_DIV_RE,
  LOGIN_WALL_INPUT_RE,
  LOGIN_WALL_TEXT_RE,
  MAX_HTML_INSPECT_BYTES,
  PAUSED_APP_MARKERS,
  VERDICT_REASONS,
} from "@/lib/constants";
import type { LinkType } from "@/lib/types";
import type { VerdictDecision } from "@/lib/verdictMachine";

const INSPECTABLE_LINK_TYPES = new Set<LinkType>(["LIVE_DEMO", "PORTFOLIO", "UNKNOWN"]);
const MEANINGFUL_TEXT_MIN_CHARS = 40;
const LOGIN_PAGE_MAX_TEXT_CHARS = 2500;

/** Removes non-rendered blocks so bundled JS/CSS strings do not trigger false warnings. */
export function extractVisibleHtmlText(rawHtml: string, includeHeadTitle = true): string {
  let html = rawHtml.slice(0, MAX_HTML_INSPECT_BYTES);
  if (!includeHeadTitle) {
    html = html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, " ");
  }
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function inspectHtmlContent(
  rawHtml: string,
  linkType: LinkType = "LIVE_DEMO",
): VerdictDecision | null {
  if (!INSPECTABLE_LINK_TYPES.has(linkType)) {
    return null;
  }

  const snippet = rawHtml.slice(0, MAX_HTML_INSPECT_BYTES);
  if (!snippet.trim()) {
    return { verdict: "WARNING", reason: VERDICT_REASONS.EMPTY_SHELL };
  }

  const visibleWithTitle = extractVisibleHtmlText(snippet, true);
  const lowerVisible = visibleWithTitle.toLowerCase();

  if (PAUSED_APP_MARKERS.some((marker) => lowerVisible.includes(marker))) {
    return { verdict: "WARNING", reason: VERDICT_REASONS.PAUSED_APP };
  }

  if (BROKEN_HTML_MARKERS.some((marker) => lowerVisible.includes(marker))) {
    return { verdict: "WARNING", reason: VERDICT_REASONS.BROKEN_200 };
  }

  const visibleBodyOnly = extractVisibleHtmlText(snippet, false);
  if (
    LOGIN_WALL_INPUT_RE.test(snippet) &&
    LOGIN_WALL_TEXT_RE.test(visibleWithTitle) &&
    visibleBodyOnly.length < LOGIN_PAGE_MAX_TEXT_CHARS
  ) {
    return { verdict: "WARNING", reason: VERDICT_REASONS.LOGIN_WALL };
  }

  if (
    EMPTY_ROOT_DIV_RE.test(snippet) &&
    visibleBodyOnly.length < MEANINGFUL_TEXT_MIN_CHARS
  ) {
    return { verdict: "WARNING", reason: VERDICT_REASONS.EMPTY_SHELL };
  }

  const hasBodyTag = /<body\b/i.test(snippet);
  if (hasBodyTag && visibleBodyOnly.length === 0 && !/<(?:img|svg|canvas|video|iframe)\b/i.test(snippet)) {
    return { verdict: "WARNING", reason: VERDICT_REASONS.EMPTY_SHELL };
  }

  return null;
}
