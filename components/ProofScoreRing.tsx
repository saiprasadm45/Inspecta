"use client";

import type { LiveScanStatus } from "@/lib/scanStore";
import { cn } from "@/lib/utils";

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export type ProofScoreRingProps = {
  score: number;
  completed: number;
  total: number;
  status: LiveScanStatus;
};

export function ProofScoreRing({ score, completed, total, status }: ProofScoreRingProps) {
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const hasProgress = completed > 0 || status === "complete";
  const dashOffset = hasProgress
    ? CIRCUMFERENCE * (1 - clampedScore / 100)
    : CIRCUMFERENCE;

  const strokeColorClass = !hasProgress
    ? "text-muted-foreground"
    : clampedScore >= 80
      ? "text-verified"
      : clampedScore >= 55
        ? "text-warning"
        : "text-destructive";

  const statusHeadline =
    status === "scanning"
      ? "Proof Score Calculating"
      : status === "cancelled"
        ? "Scan Cancelled"
        : status === "error"
          ? "Scan Interrupted"
          : "Proof Score Ready";

  return (
    <div className="flex items-center gap-5 border-b border-border bg-surface p-6">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="transparent"
            stroke="currentColor"
            strokeWidth="6"
            className="text-border"
          />
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="transparent"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className={cn("transition-[stroke-dashoffset] duration-300 ease-out", strokeColorClass)}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-semibold tabular-nums leading-none text-foreground">
            {hasProgress ? clampedScore : "--"}
          </span>
          <span className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">/ 100</span>
        </div>
      </div>

      <div className="space-y-1">
        <p className="font-mono text-sm font-medium text-foreground">{statusHeadline}</p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {completed} of {total} link{total === 1 ? "" : "s"} checked.
          {status === "scanning" ? " Streaming results live." : ""}
        </p>
      </div>
    </div>
  );
}
