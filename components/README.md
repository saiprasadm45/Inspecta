# Components

Prop-driven UI primitives and feature components built on CSS design tokens from `app/globals.css`.

## Core Feature Components

- **`UploadZone.tsx`**: Drag-and-drop and keyboard-accessible `.pdf`/`.docx` picker validated via React Hook Form + Zod (`UploadFormSchema`, max 5 MB). Posts `FormData` to `POST /api/extract` so `pdfjs-dist` and `mammoth` stay strictly server-side.
  - Props: `onExtracted(result: ExtractApiResponse)`, `className?`.
- **`ConfirmLinksList.tsx`**: Editable `"Confirm these links"` checklist (FR-6) displaying embedded vs. fallback-extracted links, inline URL editing (`validateEditableLinkInput`), zero-links empty state (E3), and 50-link truncation note (E16).
  - Props: `fileName`, `links`, `truncatedLinkCount`, `onConfirm(confirmedLinks)`, `onReset()`.
- **`UploadWorkspace.tsx`**: Coordinates `UploadZone` → `ConfirmLinksList` → `/scan` navigation via memory-only `useScanStore`.
- **`ThemeToggle.tsx`**: Accessible light/dark theme toggle button persisting preference to `localStorage` (`inspecta-theme`) with zero cookies and CSS-driven icon state.
- **`LinkResultRow.tsx`**: Reserved-height verification feed row rendering link type badge, host, latency (`tabular-nums`), verdict badge (`HEALTHY`/`WARNING`/`DEAD`/`BOT_PROTECTED`/`UNVERIFIED` or pending spinner), and one-line reason.
  - Props: `link: ExtractedLink`, `result?: CheckResult`.
- **`ProofScoreRing.tsx`**: Animated SVG radial progress ring (`<= 350ms` ease-out) displaying live/final `0–100` Proof Score and check progress.
  - Props: `score: number`, `completed: number`, `total: number`, `status: LiveScanStatus`.
- **`ExtractedDocumentPanel.tsx`**: Left-column resume text preview with color-coded inline link highlights and mobile collapsible toggle.
  - Props: `extractedText: string`, `links: ExtractedLink[]`.
- **`ScanWorkspace.tsx`**: Split-pane live verification workspace streaming NDJSON check events from `POST /api/scan` with `AbortController` cancel support.
- **`ClaimMismatchCard.tsx`**: Renders a single GitHub claim-vs-repo comparison (`MATCH` or `MISMATCH`) with claimed tech badges, language distribution, and suggestion text.
  - Props: `match: ClaimMatch`.
- **`ReportWorkspace.tsx`**: Full audit report card screen (`/report`) with Proof Score overview, browser print-to-PDF action (`@media print` stylesheet), verified links table, GitHub repo signals, email checks, and AI feedback section.
