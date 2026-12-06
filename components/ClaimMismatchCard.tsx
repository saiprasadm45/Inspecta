import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatLanguageSummary } from "@/lib/reportHelpers";
import type { ClaimMatch } from "@/lib/types";

export type ClaimMismatchCardProps = {
  match: ClaimMatch;
};

export function ClaimMismatchCard({ match }: ClaimMismatchCardProps) {
  const isMatch = match.status === "MATCH";
  const repoLabel = match.repoUrl.replace(/^https?:\/\/(www\.)?github\.com\//i, "");

  return (
    <article className="print-break-avoid space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-semibold text-foreground">
            {repoLabel}
          </h3>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {formatLanguageSummary(match.repoLanguages)}
          </p>
        </div>

        <Badge tone={isMatch ? "verified" : "warning"}>
          {isMatch ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isMatch ? "Claim backed by repo" : "Signal mismatch"}</span>
        </Badge>
      </div>

      {match.claimedTech.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {match.claimedTech.map((tech) => (
            <Badge key={tech}>{tech}</Badge>
          ))}
        </div>
      ) : null}

      <p className="rounded-lg border border-border bg-surface p-3.5 text-sm text-foreground">
        {match.message}
      </p>
    </article>
  );
}
