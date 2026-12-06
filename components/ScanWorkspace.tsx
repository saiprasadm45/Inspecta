"use client";

import { Activity, RotateCcw, Shield } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { ExtractedDocumentPanel } from "@/components/ExtractedDocumentPanel";
import { LinkResultRow } from "@/components/LinkResultRow";
import { ProofScoreRing } from "@/components/ProofScoreRing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useScanStore } from "@/lib/scanStore";
import { streamScanRequest } from "@/lib/streamScan";

export function ScanWorkspace() {
  const {
    fileName,
    fileType,
    extractedText,
    confirmedLinks,
    scanStatus,
    liveChecks,
    liveScore,
    scanError,
    startScanSession,
    recordCheckProgress,
    completeScan,
    cancelScan,
    failScan,
    resetSession,
  } = useScanStore();

  const abortRef = useRef<AbortController | null>(null);
  const startedRef = useRef(false);

  const runLiveScan = useCallback(async () => {
    if (!fileName || !fileType || confirmedLinks.length === 0) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    startScanSession();

    try {
      await streamScanRequest(
        {
          fileName,
          fileType,
          links: confirmedLinks,
          extractedText,
        },
        {
          signal: controller.signal,
          onEvent: (event) => {
            if (event.type === "check") {
              recordCheckProgress(event.result, event.proofScore);
            } else if (event.type === "done") {
              completeScan(event.scanResult);
            } else if (event.type === "error") {
              failScan(event.message);
            }
          },
        },
      );

      if (!controller.signal.aborted && useScanStore.getState().scanStatus === "scanning") {
        failScan("Verification stream ended before completing — please try scanning again.");
      }
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      failScan(error instanceof Error ? error.message : "Scan failed — please try again.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, [
    completeScan,
    confirmedLinks,
    extractedText,
    failScan,
    fileName,
    fileType,
    recordCheckProgress,
    startScanSession,
  ]);

  useEffect(() => {
    if (
      !startedRef.current &&
      !abortRef.current &&
      (scanStatus === "idle" || scanStatus === "scanning") &&
      fileName &&
      confirmedLinks.length > 0
    ) {
      startedRef.current = true;
      void runLiveScan();
    }
  }, [confirmedLinks.length, fileName, runLiveScan, scanStatus]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
      startedRef.current = false;
    };
  }, []);

  function handleCancel() {
    abortRef.current?.abort();
    abortRef.current = null;
    cancelScan();
  }

  function handleRetry() {
    startedRef.current = true;
    void runLiveScan();
  }

  if (!fileName || !fileType || confirmedLinks.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-foreground">
          No active resume scan
        </h1>
        <p className="text-sm text-muted-foreground">
          Upload a PDF or DOCX resume first so Inspecta can extract and verify your links.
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

  const completedCount = Object.keys(liveChecks).length;
  const statusTone =
    scanStatus === "complete"
      ? "verified"
      : scanStatus === "cancelled" || scanStatus === "error"
        ? "warning"
        : "neutral";
  const statusLabel =
    scanStatus === "scanning"
      ? "Scanning"
      : scanStatus === "complete"
        ? "Complete"
        : scanStatus === "cancelled"
          ? "Cancelled"
          : scanStatus === "error"
            ? "Error"
            : "Ready";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-5 py-3 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-accent-text" aria-hidden="true" />
          <span className="font-mono text-xs">
            In-memory parsing · Zero retention · Ephemeral verification session
          </span>
        </div>
        <span className="font-mono text-xs text-foreground">Document: {fileName}</span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="order-2 lg:order-1 lg:col-span-7">
          <ExtractedDocumentPanel extractedText={extractedText} links={confirmedLinks} />
        </div>

        <aside
          aria-label="Live Verification Feed"
          className="order-1 overflow-hidden rounded-xl border border-border bg-card lg:order-2 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Activity className="h-4 w-4 text-accent-text" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-foreground">
                Live Verification Feed
              </h2>
            </div>
            <Badge tone={statusTone}>{statusLabel}</Badge>
          </div>

          <ProofScoreRing
            score={liveScore}
            completed={completedCount}
            total={confirmedLinks.length}
            status={scanStatus}
          />

          {scanError ? (
            <div
              role="alert"
              className="border-b border-border bg-destructive/10 px-5 py-3 text-sm text-destructive-text"
            >
              {scanError}
            </div>
          ) : null}

          <ul
            aria-live="polite"
            aria-busy={scanStatus === "scanning"}
            className="divide-y divide-border"
          >
            {confirmedLinks.map((link) => (
              <LinkResultRow key={link.id} link={link} result={liveChecks[link.id]} />
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-5 py-4">
            {scanStatus === "scanning" ? (
              <>
                <span className="text-sm text-muted-foreground">
                  Checking links concurrently...
                </span>
                <Button variant="secondary" size="sm" onClick={handleCancel}>
                  Cancel Scan
                </Button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={handleRetry}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Rescan</span>
                  </Button>
                  <Link
                    href="/upload"
                    onClick={() => resetSession()}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-card px-3.5 py-2 font-mono text-sm font-medium text-foreground transition-colors duration-150 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
                  >
                    Scan another
                  </Link>
                </div>
                {scanStatus === "complete" ? (
                  <Link
                    href="/report"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 py-2 font-mono text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
                  >
                    View Report Card
                  </Link>
                ) : null}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
