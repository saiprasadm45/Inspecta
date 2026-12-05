# PROGRESS.md

## How to use this file
Before starting any task: read the "Next" section. After finishing a task:
move it from Next to Done, tick the box, and commit.

## Done
- [ ] P0 — Project setup, deploy to Vercel

## Next (do in this order)
- [ ] P1 — Create lib/types.ts (PRD FR-4, FR-10): LinkType, Verdict enum
      (HEALTHY/WARNING/DEAD/BOT_PROTECTED/UNVERIFIED), ScanResult, CheckResult,
      with Zod schemas.
- [ ] P2 — PDF text extraction + URL regex + cleanup + dedup (FR-2, FR-5)
- [ ] P3 — DOCX extraction via mammoth (FR-3)
- [ ] P4 — Upload screen: drop zone, file validation, "confirm links" list (FR-1, FR-6)
- [ ] P4.5 — Theming system: light/dark tokens, toggle, persists in localStorage
      (memory only, no cookie), both themes verified on every screen
- [ ] P5a — Verdict state machine + fetch logic with timeout (FR-8 to FR-13) + unit tests
- [ ] P5b — Content inspection of HTML for "200 but broken" (FR-14)
- [ ] P6 — GitHub repo checks: API calls, PAT header, RAM cache (FR-16, FR-18, FR-19)
- [ ] P7 — Email typo check (FR-17) + Proof Score algorithm (FR-27) + unit tests
- [ ] P8 — Live scan screen with streaming results (screen S2)
- [ ] P9 — Report card screen + print stylesheet (screen S3, FR-28)
- [ ] P10 — Gemini summary route + graceful fallback (FR-23 to FR-26)
- [ ] P11 — Claim-vs-repo matcher (FR-21, FR-22)
- [ ] P12 — Responsive + accessibility + SEO polish
- [ ] P13 — Playwright e2e tests + final QA

## Rules
- Only ONE task per AI session.
- Never start a task that depends on an unticked task above it.