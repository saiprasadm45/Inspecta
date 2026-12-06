# Components

Prop-driven UI primitives and feature components built on CSS design tokens from `app/globals.css`.

## Core Feature Components

- **`UploadZone.tsx`**: Drag-and-drop and keyboard-accessible `.pdf`/`.docx` picker validated via React Hook Form + Zod (`UploadFormSchema`, max 5 MB). Posts `FormData` to `POST /api/extract` so `pdfjs-dist` and `mammoth` stay strictly server-side.
  - Props: `onExtracted(result: ExtractApiResponse)`, `className?`.
- **`ConfirmLinksList.tsx`**: Editable `"Confirm these links"` checklist (FR-6) displaying embedded vs. fallback-extracted links, inline URL editing (`validateEditableLinkInput`), zero-links empty state (E3), and 50-link truncation note (E16).
  - Props: `fileName`, `links`, `truncatedLinkCount`, `onConfirm(confirmedLinks)`, `onReset()`.
- **`UploadWorkspace.tsx`**: Coordinates `UploadZone` → `ConfirmLinksList` → confirmed session state via memory-only `useScanStore`.
- **`ThemeToggle.tsx`**: Accessible light/dark theme toggle button persisting preference to `localStorage` (`inspecta-theme`) with zero cookies and CSS-driven icon state.
