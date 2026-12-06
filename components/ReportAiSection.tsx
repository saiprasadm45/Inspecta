import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AiSummary } from "@/lib/types";

export function ReportAiSection({
  aiSummary,
  aiUnavailableReason,
}: {
  aiSummary: AiSummary | null;
  aiUnavailableReason?: string;
}) {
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
        {aiSummary ? <Badge>{aiSummary.overall_tone}</Badge> : null}
      </div>

      {aiSummary ? (
        <div className="print-break-avoid space-y-5 rounded-xl border border-border bg-card p-6">
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-wider text-accent-text">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Recruiter&apos;s-eye view</span>
            </h3>
            <p className="text-sm leading-relaxed text-foreground">{aiSummary.summary_en}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {aiSummary.recruiter_view}
            </p>
          </div>

          {aiSummary.prioritized_fixes.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-foreground">
                Prioritized Fixes
              </h3>
              <ol className="list-inside list-decimal space-y-2 text-sm text-foreground">
                {aiSummary.prioritized_fixes.map((fix, idx) => (
                  <li key={idx} className="leading-relaxed text-muted-foreground">
                    <span className="text-foreground">{fix}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="print-break-avoid rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {aiUnavailableReason ??
            "AI summary unavailable right now — your deterministic checks above are still 100% valid."}
        </div>
      )}
    </section>
  );
}
