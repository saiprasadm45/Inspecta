import type { Page } from "@playwright/test";
import type { ScanRequest, ScanStreamEvent } from "../lib/scanContract";
import type { AiSummary, CheckResult, ClaimMatch, Verdict } from "../lib/types";

type ExtractedLinkItem = ScanRequest["links"][number];

export interface PdfPageSpec {
  lines?: Array<{ text: string; x: number; y: number }>;
  links?: Array<{ uri: string; rect: [number, number, number, number] }>;
}

/** Builds a minimal valid PDF 1.4 buffer in memory for upload tests. */
export function buildSyntheticPdf(pages: PdfPageSpec[]): Buffer {
  const objects: string[] = [];
  const pageObjectIds: number[] = [];
  let nextId = 4;

  const pageEntries = pages.map((page) => {
    const pageId = nextId++;
    const contentId = nextId++;
    const links = page.links ?? [];
    const annotIds = links.map(() => nextId++);
    const textOps = (page.lines ?? [])
      .map((line) => {
        const escaped = line.text.replace(/[()\\]/g, "\\$&");
        return `BT /F1 12 Tf ${line.x} ${line.y} Td (${escaped}) Tj ET`;
      })
      .join("\n");

    pageObjectIds.push(pageId);
    return { pageId, contentId, annotIds, stream: textOps, links };
  });

  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";

  for (const entry of pageEntries) {
    const annotsField =
      entry.annotIds.length > 0
        ? ` /Annots [${entry.annotIds.map((id) => `${id} 0 R`).join(" ")}]`
        : "";
    objects[entry.pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${entry.contentId} 0 R${annotsField} >>`;
    objects[entry.contentId] =
      `<< /Length ${Buffer.byteLength(entry.stream, "latin1")} >>\nstream\n${entry.stream}\nendstream`;

    entry.links.forEach((link, index) => {
      const [x1, y1, x2, y2] = link.rect;
      objects[entry.annotIds[index]] =
        `<< /Type /Annot /Subtype /Link /Rect [${x1} ${y1} ${x2} ${y2}] /Border [0 0 0] /A << /S /URI /URI (${link.uri}) >> >>`;
    });
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = Buffer.byteLength(pdf, "latin1");
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

export type MockVerdictTemplate = {
  verdict: Verdict;
  reason: string;
  httpStatus?: number;
  repoMeta?: CheckResult["repoMeta"];
};

function buildCheckFromLink(link: ExtractedLinkItem, template: MockVerdictTemplate): CheckResult {
  return {
    id: link.id,
    url: link.url,
    rawUrl: link.rawUrl,
    host: link.host,
    linkType: link.linkType,
    verdict: template.verdict,
    reason: template.reason,
    latencyMs: 42,
    httpStatus: template.httpStatus,
    extractedFrom: link.extractedFrom,
    needsConfirmation: link.needsConfirmation,
    anchorText: link.anchorText,
    contextText: link.contextText,
    repoMeta: template.repoMeta,
  };
}

/** Intercepts /api/scan and /api/summary so Playwright journeys are fast and deterministic offline. */
export async function mockScanAndSummaryRoutes(
  page: Page,
  options: {
    templatesByHost: Record<string, MockVerdictTemplate>;
    proofScore: number;
    claimMatches?: ClaimMatch[];
    summaryResponse: { aiSummary: AiSummary | null; aiUnavailableReason?: string };
  },
): Promise<void> {
  await page.route("**/api/scan", async (route) => {
    const requestPayload = route.request().postDataJSON() as ScanRequest;
    const checks = requestPayload.links.map((link) => {
      const template = options.templatesByHost[link.host] ?? {
        verdict: "HEALTHY" as const,
        reason: "200 OK reachable.",
        httpStatus: 200,
      };
      return buildCheckFromLink(link, template);
    });

    const summaryCounts = {
      total: checks.length,
      healthy: checks.filter((c) => c.verdict === "HEALTHY").length,
      warning: checks.filter((c) => c.verdict === "WARNING").length,
      dead: checks.filter((c) => c.verdict === "DEAD").length,
      botProtected: checks.filter((c) => c.verdict === "BOT_PROTECTED").length,
      unverified: checks.filter((c) => c.verdict === "UNVERIFIED").length,
    };

    const events: ScanStreamEvent[] = [
      ...checks.map((result, index) => ({
        type: "check" as const,
        result,
        completed: index + 1,
        total: checks.length,
        proofScore: options.proofScore,
      })),
      {
        type: "done" as const,
        scanResult: {
          id: "scan-e2e-fixed",
          fileName: requestPayload.fileName,
          fileType: requestPayload.fileType,
          scannedAt: "2026-12-06T08:00:00.000Z",
          proofScore: options.proofScore,
          checks,
          summaryCounts,
          claimMatches: options.claimMatches ?? [],
          aiSummary: null,
          extractedText: requestPayload.extractedText,
        },
      },
    ];

    await route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: `${events.map((event) => JSON.stringify(event)).join("\n")}\n`,
    });
  });

  await page.route("**/api/summary", async (route) => {
    const accept = route.request().headers()["accept"] ?? "";
    if (accept.includes("application/x-ndjson")) {
      if (options.summaryResponse.aiSummary) {
        const ai = options.summaryResponse.aiSummary;
        const halfLen = Math.max(4, Math.floor(ai.summary_en.length / 2));
        const ndjson = [
          {
            type: "chunk",
            partial: {
              overall_tone: ai.overall_tone,
              summary_en: ai.summary_en.slice(0, halfLen),
            },
          },
          {
            type: "chunk",
            partial: {
              overall_tone: ai.overall_tone,
              summary_en: ai.summary_en,
              recruiter_view: ai.recruiter_view,
            },
          },
          {
            type: "done",
            aiSummary: ai,
          },
        ]
          .map((evt) => JSON.stringify(evt))
          .join("\n");

        await route.fulfill({
          status: 200,
          contentType: "application/x-ndjson",
          body: `${ndjson}\n`,
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: `${JSON.stringify({
          type: "unavailable",
          aiUnavailableReason:
            options.summaryResponse.aiUnavailableReason ??
            "AI summary unavailable right now — your checks are still 100% valid.",
        })}\n`,
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(options.summaryResponse),
    });
  });
}
