import { create } from "zustand";
import type { ExtractedLink } from "@/lib/linkClassifier";
import type { PartialAiSummary } from "@/lib/summaryContract";
import type { AiSummary, CheckResult, ScanResult } from "@/lib/types";

export type LiveScanStatus = "idle" | "scanning" | "complete" | "cancelled" | "error";
export type AiFetchStatus = "idle" | "loading" | "done";

export type ScanSessionState = {
  fileName: string | null;
  fileType: "pdf" | "docx" | null;
  pageCount: number | null;
  extractedText: string;
  extractedLinks: ExtractedLink[];
  confirmedLinks: ExtractedLink[];
  truncatedLinkCount: number;
  isConfirmed: boolean;
  scanStatus: LiveScanStatus;
  liveChecks: Record<string, CheckResult>;
  liveScore: number;
  scanError: string | null;
  scanResult: ScanResult | null;
  aiStatus: AiFetchStatus;
  aiPartialSummary: PartialAiSummary | null;
  setExtractionResult: (payload: {
    fileName: string;
    fileType: "pdf" | "docx";
    pageCount?: number;
    text: string;
    links: ExtractedLink[];
    truncatedLinkCount: number;
  }) => void;
  setConfirmedLinks: (links: ExtractedLink[]) => void;
  prepareRescanSameResume: () => void;
  startScanSession: () => void;
  recordCheckProgress: (result: CheckResult, proofScore: number) => void;
  completeScan: (scanResult: ScanResult) => void;
  setAiLoading: () => void;
  setAiPartialSummary: (partial: PartialAiSummary | null) => void;
  setAiSummaryResult: (aiSummary: AiSummary | null, aiUnavailableReason?: string) => void;
  cancelScan: () => void;
  failScan: (message: string) => void;
  reopenConfirmation: () => void;
  resetSession: () => void;
};

const INITIAL_STATE = {
  fileName: null,
  fileType: null,
  pageCount: null,
  extractedText: "",
  extractedLinks: [] as ExtractedLink[],
  confirmedLinks: [] as ExtractedLink[],
  truncatedLinkCount: 0,
  isConfirmed: false,
  scanStatus: "idle" as LiveScanStatus,
  liveChecks: {} as Record<string, CheckResult>,
  liveScore: 0,
  scanError: null as string | null,
  scanResult: null as ScanResult | null,
  aiStatus: "idle" as AiFetchStatus,
  aiPartialSummary: null as PartialAiSummary | null,
};

/** Memory-only scan session store (zero cookies, storage, or server persistence). */
export const useScanStore = create<ScanSessionState>((set) => ({
  ...INITIAL_STATE,
  setExtractionResult: (payload) =>
    set({
      ...INITIAL_STATE,
      fileName: payload.fileName,
      fileType: payload.fileType,
      pageCount: payload.pageCount ?? null,
      extractedText: payload.text,
      extractedLinks: payload.links,
      confirmedLinks: payload.links,
      truncatedLinkCount: payload.truncatedLinkCount,
    }),
  setConfirmedLinks: (links) =>
    set({
      confirmedLinks: links,
      isConfirmed: true,
      scanStatus: "idle",
      liveChecks: {},
      liveScore: 0,
      scanError: null,
      scanResult: null,
      aiStatus: "idle",
      aiPartialSummary: null,
    }),
  prepareRescanSameResume: () =>
    set({
      isConfirmed: true,
      scanStatus: "idle",
      liveChecks: {},
      liveScore: 0,
      scanError: null,
      scanResult: null,
      aiStatus: "idle",
      aiPartialSummary: null,
    }),
  startScanSession: () =>
    set({
      scanStatus: "scanning",
      liveChecks: {},
      liveScore: 100,
      scanError: null,
      scanResult: null,
      aiStatus: "idle",
      aiPartialSummary: null,
    }),
  recordCheckProgress: (result, proofScore) =>
    set((state) => ({
      liveChecks: { ...state.liveChecks, [result.id]: result },
      liveScore: proofScore,
    })),
  completeScan: (scanResult) =>
    set({
      scanStatus: "complete",
      liveScore: scanResult.proofScore,
      scanResult,
      scanError: null,
      aiStatus: scanResult.aiSummary ? "done" : "idle",
    }),
  setAiLoading: () => set({ aiStatus: "loading", aiPartialSummary: null }),
  setAiPartialSummary: (partial) => set({ aiPartialSummary: partial }),
  setAiSummaryResult: (aiSummary, aiUnavailableReason) =>
    set((state) => ({
      aiStatus: "done",
      aiPartialSummary: null,
      scanResult: state.scanResult
        ? {
            ...state.scanResult,
            aiSummary,
            aiUnavailableReason,
          }
        : null,
    })),
  cancelScan: () =>
    set((state) => ({
      scanStatus: state.scanStatus === "complete" ? "complete" : "cancelled",
    })),
  failScan: (message) =>
    set({
      scanStatus: "error",
      scanError: message,
    }),
  reopenConfirmation: () =>
    set({
      isConfirmed: false,
      scanStatus: "idle",
    }),
  resetSession: () => set(INITIAL_STATE),
}));
