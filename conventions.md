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
- Commit after every successfully completed task (typecheck and relevant tests pass). Use conventional commit format: type(scope): short description. Choose the commit type based on the actual changes: feat for new features, fix for bug fixes, refactor for code improvements without behavior changes, docs for documentation, test for tests, chore for maintenance/configuration, and perf for performance improvements. Use a meaningful scope when appropriate. Keep messages concise, natural, and descriptive. Never include task IDs, phase numbers, priority labels, or progress references (P0, P1, P2, P3, etc.) in commit messages.
- Never commit .env.local, node_modules, or real resumes.