import { create } from "zustand";
import type { ExtractedLink } from "@/lib/linkClassifier";

export type ScanSessionState = {
  fileName: string | null;
  fileType: "pdf" | "docx" | null;
  pageCount: number | null;
  extractedText: string;
  extractedLinks: ExtractedLink[];
  confirmedLinks: ExtractedLink[];
  truncatedLinkCount: number;
  isConfirmed: boolean;
  setExtractionResult: (payload: {
    fileName: string;
    fileType: "pdf" | "docx";
    pageCount?: number;
    text: string;
    links: ExtractedLink[];
    truncatedLinkCount: number;
  }) => void;
  setConfirmedLinks: (links: ExtractedLink[]) => void;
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
};

/** Memory-only scan session store (zero cookies, storage, or server persistence). */
export const useScanStore = create<ScanSessionState>((set) => ({
  ...INITIAL_STATE,
  setExtractionResult: (payload) =>
    set({
      fileName: payload.fileName,
      fileType: payload.fileType,
      pageCount: payload.pageCount ?? null,
      extractedText: payload.text,
      extractedLinks: payload.links,
      confirmedLinks: payload.links,
      truncatedLinkCount: payload.truncatedLinkCount,
      isConfirmed: false,
    }),
  setConfirmedLinks: (links) =>
    set({
      confirmedLinks: links,
      isConfirmed: true,
    }),
  reopenConfirmation: () => set({ isConfirmed: false }),
  resetSession: () => set(INITIAL_STATE),
}));
