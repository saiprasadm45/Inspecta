# Conventions

## Structure
- app/     → pages & API routes only (App Router,folder routing)
- components/ → UI components (reusable, prop-driven, one per file)
- lib/     → logic: types.ts, extraction.ts, verifier.ts, score.ts, cache.ts
- fixtures/    → test resumes (NEVER commit real people's resumes — .gitignore them)
- design/ -> approved Stitch mockups (screenshots + exported HTML/Tailwind)

## Naming
- Components: PascalCase files (UploadZone.tsx)
- Functions/lib: camelCase files (verifier.ts)
- Types end in purpose, not "Interface": ScanResult, CheckResult, Verdict

## Code rules
- TypeScript strict. No `any`. Zod-validate every external input (file, URL, API response).
- All magic strings (error phrases, verdicts, hosts) live in src/lib/constants.ts — never inline.
- One component = one job. If a file passes ~150 lines, split it.
- Comments only for WHY, never WHAT.
- English error messages written for a non-technical job seeker. No dev jargon in UI.

## Git
- Commit after every green task. Format: `feat(P5a): verdict state machine` / `fix: ...` / `docs: ...`
- Never commit .env.local, node_modules, or real resumes.