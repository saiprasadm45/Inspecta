# AGENTS.md

- Read PRD.md for full requirements. Read PROGRESS.md to know what's done and what's next.
- Stack is LOCKED: Next.js App Router, TypeScript, Tailwind, shadcn/ui, Framer Motion, Zod, React Hook Form, Zustand. Never add new libraries without asking.
- Facts from code, words from AI: verdicts are computed deterministically in TypeScript; Gemini only writes summaries.
- NEVER mark a link as DEAD unless PRD FR-11 conditions are met. Ambiguous = UNVERIFIED or BOT_PROTECTED.
- Never persist user data. No database, no file writes, no cookies.
- Work on ONE task at a time. Small changes. Run typecheck after each change.
- Do not touch v2.md items.


- Theming: light/dark via Tailwind CSS variables in globals.css. No hardcoded
  colors in components. Respect prefers-reduced-motion; all Framer Motion
  animations ≤350ms.

  - NEVER read, print, move, or modify .env.local. Keys are managed by the
  human. If code needs a new env var, list the variable name in the task
  output and stop — the human will add the value.

## Git & commits
- After completing a task successfully (build/typecheck passes), YOU commit.
- Infer commit type from the change: feat (new feature), fix (bug fix),
  refactor (no behavior change), docs (md files), chore (config/deps),
  test (tests only). Format: "type(scope): short message", e.g.
  "feat(verifier): bounded concurrency fetch pool".
- One commit per completed task. Never commit .env.local, node_modules, or fixtures/*.pdf|docx.
- Never push to main with failing typecheck. If tests fail, fix or report back — don't commit broken code.
- After committing, run git push. If push fails (auth/network), report and
  move on — never force-push.
