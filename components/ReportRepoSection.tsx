import { Code2 } from "lucide-react";
import { ClaimMismatchCard } from "@/components/ClaimMismatchCard";
import { Badge } from "@/components/ui/badge";
import { formatLanguageSummary } from "@/lib/reportHelpers";
import { isRepoStale } from "@/lib/score";
import type { CheckResult, ClaimMatch } from "@/lib/types";

export function ReportRepoSection({
  checks,
  claimMatches,
}: {
  checks: CheckResult[];
  claimMatches: ClaimMatch[];
}) {
  const repoChecks = checks.filter((check) => check.linkType === "GITHUB_REPO");

  return (
    <section aria-labelledby="section-github-signals" className="space-y-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 id="section-github-signals" className="font-display text-2xl font-semibold text-foreground">
            3. GitHub Repository Signals
          </h2>
          <p className="text-sm text-muted-foreground">
            Public repository metadata, README presence, commit recency, and language breakdown.
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {repoChecks.length} repositor{repoChecks.length === 1 ? "y" : "ies"}
        </span>
      </div>

      {claimMatches.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {claimMatches.map((match) => (
            <ClaimMismatchCard key={match.repoUrl} match={match} />
          ))}
        </div>
      ) : null}

      {repoChecks.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No GitHub repository links were included in this scan.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {repoChecks.map((check) => {
            const meta = check.repoMeta;
            const stale = meta ? isRepoStale(meta.pushedAt) : false;

            return (
              <article
                key={check.id}
                className="print-break-avoid space-y-3 rounded-xl border border-border bg-card p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Code2 className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
                    <h3 className="truncate font-display text-base font-semibold text-foreground">
                      {meta?.fullName ?? check.url.replace(/^https?:\/\/(www\.)?github\.com\//i, "")}
                    </h3>
                  </div>
                  <Badge tone={check.verdict === "HEALTHY" ? "verified" : check.verdict === "WARNING" ? "warning" : "neutral"}>
                    {check.verdict === "HEALTHY" ? "Active" : check.verdict === "WARNING" ? "Warning" : "Unverified"}
                  </Badge>
                </div>

                {meta ? (
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p className="font-mono text-xs text-foreground">
                      {formatLanguageSummary(meta.languages)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={meta.hasReadme ? "verified" : "warning"}>
                        {meta.hasReadme ? "README present" : "Missing README"}
                      </Badge>
                      <Badge tone={stale ? "warning" : "neutral"}>
                        {stale ? "Stale (>6 months)" : "Recently updated"}
                      </Badge>
                      {meta.archived ? <Badge tone="warning">Archived</Badge> : null}
                      <Badge>{meta.sizeKb} KB</Badge>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{check.reason}</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
