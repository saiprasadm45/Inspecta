"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  PauseCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ExtractedLink } from "@/lib/linkClassifier";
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

const VERDICT_CONFIG: Record<
  Verdict,
  { label: string; tone: "verified" | "warning" | "destructive" | "neutral"; Icon: typeof CheckCircle2 }
> = {
  HEALTHY: { label: "Verified", tone: "verified", Icon: CheckCircle2 },
  WARNING: { label: "Warning", tone: "warning", Icon: AlertTriangle },
  DEAD: { label: "Dead", tone: "destructive", Icon: XCircle },
  BOT_PROTECTED: { label: "Bot-protected", tone: "neutral", Icon: Lock },
  UNVERIFIED: { label: "Unverified", tone: "neutral", Icon: PauseCircle },
};

export type LinkResultRowProps = {
  link: ExtractedLink;
  result?: CheckResult;
};

export function LinkResultRow({ link, result }: LinkResultRowProps) {
  const displayHost = result?.host ?? link.host;
  const verdictMeta = result ? VERDICT_CONFIG[result.verdict] : null;
  const VerdictIcon = verdictMeta?.Icon;

  return (
    <motion.li
      initial={{ opacity: 0.7 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="flex min-h-[84px] items-start justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-surface-hover"
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{LINK_TYPE_LABELS[link.linkType]}</Badge>
          <span className="truncate font-mono text-sm font-medium text-foreground">
            {displayHost}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {result ? result.reason : "Checking link..."}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {verdictMeta && VerdictIcon ? (
          <Badge tone={verdictMeta.tone}>
            <VerdictIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{verdictMeta.label}</span>
          </Badge>
        ) : (
          <Badge tone="neutral">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>Checking</span>
          </Badge>
        )}

        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {result ? `${result.latencyMs}ms${result.cached ? " · cached" : ""}` : "--"}
        </span>
      </div>
    </motion.li>
  );
}
