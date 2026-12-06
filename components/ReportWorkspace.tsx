"use client";

import { ArrowLeft, Download, FileText, RotateCcw, Shield } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { z } from "zod";
import { ProofScoreRing } from "@/components/ProofScoreRing";
import { ReportAiSection } from "@/components/ReportAiSection";
import { ReportEmailSection } from "@/components/ReportEmailSection";
import { ReportLinksTable } from "@/components/ReportLinksTable";
import { ReportRepoSection } from "@/components/ReportRepoSection";
import { Button } from "@/components/ui/button";
import { AI_UNAVAILABLE_MESSAGE } from "@/lib/constants";
import { describeProofScore, formatAuditTimestamp } from "@/lib/reportHelpers";
import { useScanStore } from "@/lib/scanStore";
import { AiSummarySchema } from "@/lib/types";

const SummaryApiClientSchema = z.object({
  aiSummary: AiSummarySchema.nullable(),
  aiUnavailableReason: z.string().optional(),
});

export function ReportWorkspace() {
  const { scanResult, aiStatus, setAiLoading, setAiSummaryResult, resetSession } = useScanStore();
  const requestedScanIdRef = useRef<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
      aiAbortRef.current = null;
      requestedScanIdRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (
      !scanResult ||
      (aiStatus !== "idle" && aiStatus !== "loading") ||
      requestedScanIdRef.current === scanResult.id ||
      aiAbortRef.current
    ) {
      return;
    }

    requestedScanIdRef.current = scanResult.id;
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiLoading();

    fetch("/api/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        fileName: scanResult.fileName,
        proofScore: scanResult.proofScore,
        summaryCounts: scanResult.summaryCounts,
        checks: scanResult.checks,
        claimMatches: scanResult.claimMatches,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          setAiSummaryResult(null, AI_UNAVAILABLE_MESSAGE);
          return;
        }
        const parsed = SummaryApiClientSchema.safeParse(await res.json());
        if (!parsed.success) {
          setAiSummaryResult(null, AI_UNAVAILABLE_MESSAGE);
          return;
        }
        setAiSummaryResult(parsed.data.aiSummary, parsed.data.aiUnavailableReason);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAiSummaryResult(null, AI_UNAVAILABLE_MESSAGE);
        }
      })
      .finally(() => {
        if (aiAbortRef.current === controller) {
          aiAbortRef.current = null;
        }
      });
  }, [aiStatus, scanResult, setAiLoading, setAiSummaryResult]);

  if (!scanResult) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-border bg-card p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-foreground">
          No audit report ready yet
        </h1>
        <p className="text-sm text-muted-foreground">
          Upload and scan a resume first to view your Proof Score and downloadable report card.
        </p>
        <Link
          href="/upload"
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-5 py-2.5 font-mono text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
        >
          Upload Resume
        </Link>
      </div>
    );
  }

  const interpretation = describeProofScore(scanResult.proofScore, scanResult.summaryCounts);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-5 py-3 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-accent-text" aria-hidden="true" />
          <span className="font-mono text-xs">
            Zero-retention session · Nothing saved on server · Cleared on tab close
          </span>
        </div>
        <span className="font-mono text-xs text-foreground">Report ID: {scanResult.id}</span>
      </div>

      <section
        aria-label="Report Overview"
        className="print-break-avoid rounded-xl border border-border bg-card p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-xs text-muted-foreground">
              <FileText className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <span className="text-foreground">{scanResult.fileName}</span>
              <span aria-hidden="true">|</span>
              <span>Audited {formatAuditTimestamp(scanResult.scannedAt)}</span>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
                Resume Proof Audit Report
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
                {interpretation}
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-3 pt-1">
              <Button onClick={() => window.print()}>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download report (PDF)</span>
              </Button>
              <Link
                href="/upload"
                onClick={() => resetSession()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border bg-surface px-5 py-2.5 font-mono text-sm font-medium text-foreground transition-colors duration-150 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Scan another</span>
              </Link>
              <Link
                href="/scan"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 font-mono text-sm text-muted-foreground transition-colors duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Live view</span>
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border lg:col-span-5">
            <ProofScoreRing
              score={scanResult.proofScore}
              completed={scanResult.summaryCounts.total}
              total={scanResult.summaryCounts.total}
              status="complete"
            />
            <div className="grid grid-cols-3 divide-x divide-border bg-card text-center font-mono text-xs">
              <div className="p-3">
                <p className="text-base font-semibold tabular-nums text-accent-text">
                  {scanResult.summaryCounts.healthy}
                </p>
                <p className="text-muted-foreground">Verified</p>
              </div>
              <div className="p-3">
                <p className="text-base font-semibold tabular-nums text-warning">
                  {scanResult.summaryCounts.warning}
                </p>
                <p className="text-muted-foreground">Warnings</p>
              </div>
              <div className="p-3">
                <p className="text-base font-semibold tabular-nums text-destructive-text">
                  {scanResult.summaryCounts.dead}
                </p>
                <p className="text-muted-foreground">Dead</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <ReportLinksTable checks={scanResult.checks} />
      <ReportRepoSection checks={scanResult.checks} claimMatches={scanResult.claimMatches} />
      <ReportEmailSection checks={scanResult.checks} />
      <ReportAiSection
        aiSummary={scanResult.aiSummary}
        aiUnavailableReason={scanResult.aiUnavailableReason}
        isLoading={aiStatus === "loading"}
      />
    </div>
  );
}
