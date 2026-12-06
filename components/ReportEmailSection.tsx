import { AlertTriangle, CheckCircle2, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CheckResult } from "@/lib/types";

export function ReportEmailSection({ checks }: { checks: CheckResult[] }) {
  const emailChecks = checks.filter((check) => check.linkType === "EMAIL");

  return (
    <section aria-labelledby="section-email-checks" className="space-y-4">
      <div>
        <h2 id="section-email-checks" className="font-display text-2xl font-semibold text-foreground">
          3. Email Checks
        </h2>
        <p className="text-sm text-muted-foreground">
          Offline RFC-style syntax verification and common provider typo detection.
        </p>
      </div>

      {emailChecks.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No email addresses were included in this scan.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {emailChecks.map((check) => {
            const isHealthy = check.verdict === "HEALTHY";
            const address = check.url.replace(/^mailto:/i, "");

            return (
              <article
                key={check.id}
                className="print-break-avoid space-y-3 rounded-xl border border-border bg-card p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
                    <span className="truncate font-mono text-sm font-medium text-foreground">
                      {address}
                    </span>
                  </div>
                  <Badge tone={isHealthy ? "verified" : "warning"}>
                    {isHealthy ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isHealthy ? "Valid" : "Needs review"}</span>
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{check.reason}</p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
