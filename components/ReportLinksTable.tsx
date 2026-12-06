import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Lock,
  PauseCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CheckResult, LinkType, Verdict } from "@/lib/types";

const LINK_TYPE_LABELS: Record<LinkType, string> = {
  EMAIL: "Email",
  GITHUB_REPO: "GitHub Repo",
  LIVE_DEMO: "Live Demo",
  PORTFOLIO: "Portfolio",
  LINKEDIN: "LinkedIn",
  OTHER_SOCIAL: "Social",
  DOCS: "Docs",
  UNKNOWN: "Link",
};

const VERDICT_META: Record<
  Verdict,
  { label: string; tone: "verified" | "warning" | "destructive" | "neutral"; Icon: typeof CheckCircle2 }
> = {
  HEALTHY: { label: "Verified", tone: "verified", Icon: CheckCircle2 },
  WARNING: { label: "Warning", tone: "warning", Icon: AlertTriangle },
  DEAD: { label: "Dead", tone: "destructive", Icon: XCircle },
  BOT_PROTECTED: { label: "Bot-protected", tone: "neutral", Icon: Lock },
  UNVERIFIED: { label: "Unverified", tone: "neutral", Icon: PauseCircle },
};

export function ReportLinksTable({ checks }: { checks: CheckResult[] }) {
  return (
    <section aria-labelledby="section-verified-links" className="space-y-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 id="section-verified-links" className="font-display text-2xl font-semibold text-foreground">
            1. Verified Links
          </h2>
          <p className="text-sm text-muted-foreground">
            HTTP status, TLS validity, and live-page inspection for every extracted URL and address.
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {checks.length} item{checks.length === 1 ? "" : "s"} inspected
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <ul className="divide-y divide-border md:hidden">
          {checks.map((check) => {
            const { label, tone, Icon } = VERDICT_META[check.verdict];
            const displayUrl = check.url.replace(/^mailto:/i, "");
            const isWebUrl = /^https?:\/\//i.test(check.url);

            return (
              <li key={check.id} className="print-break-avoid space-y-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge>{LINK_TYPE_LABELS[check.linkType]}</Badge>
                  <div className="flex items-center gap-2">
                    <Badge tone={tone}>
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </Badge>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {check.latencyMs}ms
                    </span>
                  </div>
                </div>
                <p className="break-all font-mono text-xs text-foreground">
                  {isWebUrl ? (
                    <a
                      href={check.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <span>{displayUrl}</span>
                      <ExternalLink className="no-print h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </a>
                  ) : (
                    displayUrl
                  )}
                </p>
                <p className="text-sm text-muted-foreground">{check.reason}</p>
                {check.finalUrl ? (
                  <p className="break-all font-mono text-xs text-muted-foreground">
                    Redirects to: {check.finalUrl}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-surface font-mono text-xs text-muted-foreground">
                <th className="px-5 py-3.5 font-medium">Target</th>
                <th className="px-5 py-3.5 font-medium">Type</th>
                <th className="px-5 py-3.5 font-medium">Verdict</th>
                <th className="px-5 py-3.5 font-medium">Latency</th>
                <th className="px-5 py-3.5 font-medium">Audit Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {checks.map((check) => {
                const { label, tone, Icon } = VERDICT_META[check.verdict];
                const displayUrl = check.url.replace(/^mailto:/i, "");
                const isWebUrl = /^https?:\/\//i.test(check.url);

                return (
                  <tr key={check.id} className="print-break-avoid hover:bg-surface-hover">
                    <td className="max-w-[260px] px-5 py-4 font-mono text-xs text-foreground">
                      {isWebUrl ? (
                        <a
                          href={check.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 break-all hover:underline"
                        >
                          <span className="truncate">{displayUrl}</span>
                          <ExternalLink className="no-print h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="break-all">{displayUrl}</span>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <Badge>{LINK_TYPE_LABELS[check.linkType]}</Badge>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <Badge tone={tone}>
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </Badge>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums whitespace-nowrap text-muted-foreground">
                      {check.latencyMs}ms
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      <p className="text-foreground">{check.reason}</p>
                      {check.finalUrl ? (
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          Redirects to: {check.finalUrl}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
