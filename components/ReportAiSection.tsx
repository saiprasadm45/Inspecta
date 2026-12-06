"use client";

import { Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AI_UNAVAILABLE_MESSAGE } from "@/lib/constants";
import type { PartialAiSummary } from "@/lib/summaryContract";
import type { AiSummary } from "@/lib/types";

export function ReportAiSection({
  aiSummary,
  partialSummary = null,
  aiUnavailableReason,
  isLoading = false,
}: {
  aiSummary: AiSummary | null;
  partialSummary?: PartialAiSummary | null;
  aiUnavailableReason?: string;
  isLoading?: boolean;
}) {
  const activeSummary: PartialAiSummary | null = aiSummary ?? (isLoading ? partialSummary : null);
  const hasStreamedText = Boolean(
    activeSummary &&
      (activeSummary.overall_tone ||
        activeSummary.summary_en ||
        activeSummary.recruiter_view ||
        (activeSummary.prioritized_fixes && activeSummary.prioritized_fixes.length > 0)),
  );

  return (
    <section aria-labelledby="section-ai-feedback" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 id="section-ai-feedback" className="font-display text-2xl font-semibold text-foreground">
            4. AI Feedback
          </h2>
          <p className="text-sm text-muted-foreground">
            Recruiter-perspective summary and prioritized fixes generated from deterministic checks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isLoading ? (
            <Badge tone="neutral">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Streaming</span>
            </Badge>
          ) : null}
          {activeSummary?.overall_tone ? <Badge>{activeSummary.overall_tone}</Badge> : null}
        </div>
      </div>

      {isLoading && !hasStreamedText ? (
        <div
          aria-live="polite"
          className="no-print flex items-center gap-3 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground"
        >
          <Loader2 className="h-4 w-4 animate-spin text-accent-text" aria-hidden="true" />
          <span>Streaming recruiter&apos;s-eye summary...</span>
        </div>
      ) : activeSummary && hasStreamedText ? (
        <div
          aria-live="polite"
          className="print-break-avoid space-y-5 rounded-xl border border-border bg-card p-6"
        >
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-wider text-accent-text">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Recruiter&apos;s-eye view</span>
            </h3>
            {activeSummary.summary_en ? (
              <p className="text-sm leading-relaxed text-foreground">{activeSummary.summary_en}</p>
            ) : null}
            {activeSummary.recruiter_view ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {activeSummary.recruiter_view}
              </p>
            ) : null}
          </div>

          {activeSummary.prioritized_fixes && activeSummary.prioritized_fixes.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-foreground">
                Prioritized Fixes
              </h3>
              <ol className="list-inside list-decimal space-y-2 text-sm text-foreground">
                {activeSummary.prioritized_fixes.map((fix, idx) => (
                  <li key={idx} className="leading-relaxed text-muted-foreground">
                    <span className="text-foreground">{fix}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="print-break-avoid space-y-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          <p>{aiUnavailableReason ?? AI_UNAVAILABLE_MESSAGE}</p>
          <p className="font-mono text-xs text-muted-foreground">
            Note: Live AI summaries require a valid server-side GEMINI_API_KEY and network access to
            the Gemini API. All link checks and Proof Score calculations remain 100% deterministic.
          </p>
        </div>
      )}
    </section>
  );
}
