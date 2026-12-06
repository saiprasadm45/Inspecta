import { randomUUID } from "node:crypto";
import { matchRepoClaims } from "@/lib/claimMatcher";
import type { ScanRequest, ScanStreamEvent } from "@/lib/scanContract";
import { calculateProofScore, computeSummaryCounts } from "@/lib/score";
import type { CheckResult, ScanResult } from "@/lib/types";
import { verifyLinksBatch, type VerifierDeps } from "@/lib/verifier";

const encoder = new TextEncoder();

function encodeEvent(event: ScanStreamEvent): Uint8Array {
  return encoder.encode(`${JSON.stringify(event)}\n`);
}

export function createScanNdjsonStream(
  payload: ScanRequest,
  options: { signal?: AbortSignal; verifierDeps?: VerifierDeps } = {},
): ReadableStream<Uint8Array> {
  const { fileName, fileType, links, extractedText } = payload;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const completedChecks: CheckResult[] = [];
      let closed = false;

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed || options.signal?.aborted) {
          return;
        }
        controller.enqueue(chunk);
      };

      const onAbort = () => {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed.
          }
        }
      };

      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const orderedResults = await verifyLinksBatch(links, {
          deps: options.verifierDeps,
          onResult: (result) => {
            completedChecks.push(result);
            const liveScore = calculateProofScore({ checks: completedChecks }).score;
            safeEnqueue(
              encodeEvent({
                type: "check",
                result,
                completed: completedChecks.length,
                total: links.length,
                proofScore: liveScore,
              }),
            );
          },
        });

        const claimMatches = matchRepoClaims(orderedResults);
        const finalScore = calculateProofScore({
          checks: orderedResults,
          claimMatches,
        }).score;
        const scanResult: ScanResult = {
          id: `scan_${randomUUID()}`,
          fileName,
          fileType,
          scannedAt: new Date().toISOString(),
          proofScore: finalScore,
          checks: orderedResults,
          summaryCounts: computeSummaryCounts(orderedResults),
          claimMatches,
          aiSummary: null,
          extractedText,
        };

        safeEnqueue(encodeEvent({ type: "done", scanResult }));
      } catch {
        safeEnqueue(
          encodeEvent({
            type: "error",
            message: "Verification interrupted — please try scanning again.",
          }),
        );
      } finally {
        options.signal?.removeEventListener("abort", onAbort);
        if (!closed) {
          closed = true;
          controller.close();
        }
      }
    },
  });
}
