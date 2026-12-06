import type { ScanSummaryCounts } from "@/lib/types";

export function describeProofScore(
  score: number,
  counts: ScanSummaryCounts,
): string {
  if (counts.total === 0) {
    return "No verifiable links were included in this scan.";
  }
  if (score >= 90 && counts.dead === 0 && counts.warning === 0) {
    return "High verifiability. Every checked link, repo, and email passed cleanly.";
  }
  if (score >= 75 && counts.dead === 0) {
    return "Solid verifiability with minor warnings worth polishing before applying.";
  }
  if (counts.dead > 0) {
    return `${counts.dead} confirmed dead link${counts.dead === 1 ? "" : "s"} detected — fix broken URLs before sending applications.`;
  }
  return "Several warnings detected — review flagged links and repository signals below.";
}

export function formatLanguageSummary(languages: Record<string, number>): string {
  const entries = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  if (entries.length === 0) {
    return "No language breakdown reported";
  }
  return entries.map(([lang, pct]) => `${lang} ${pct}%`).join(" · ");
}

export function formatAuditTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
