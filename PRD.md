# PRODUCT REQUIREMENTS DOCUMENT — INSPECTA
**Version:** 1.0 (Final — build from this document as-is)
**Date:** December 2026
**Owner:** Saiprasad Malwatkar
**Repo:** https://github.com/saiprasadm45/Inspecta
**One-liner:** Your resume makes claims. Inspecta checks the proof.

---

## 1. OVERVIEW

Inspecta is a privacy-first, zero-login web tool that audits the proof
behind a resume. The user drops ONE file (PDF or DOCX). Inspecta extracts
every link (email, LinkedIn, portfolio, GitHub, live demos) and every
project description, verifies each link is actually working (not just
status-200-alive), cross-checks resume claims against real GitHub repo
signals, and produces a downloadable report card with a 0–100 Proof Score
and an AI-written recruiter's-eye summary.

**Core positioning:** Every resume checker (Jobscan, Resume Worded,
Enhancv, Naukri checker) grades WORDS. None verify PROOF. Inspecta is the
first consumer tool that verifies the evidence behind resume claims.

**Architecture philosophy:** privacy by design. No accounts, no database,
no storage, no cookies, no tracking pixels. The entire pipeline is one
stateless request: parse → verify → summarize → render → discard. The
server retains nothing. This is a deliberate product differentiator AND
the reason the backend stays minimal.

---

## 2. GOALS

- G1: A fresher/job-seeker scans their resume in under 30 seconds,
  without an account, and leaves with a downloadable report.
- G2: Zero false "dead link" alarms. An ambiguous result MUST be reported
  as "unverified/bot-protected," never as dead.
- G3: Catch "HTTP 200 but actually broken" pages (blank shells, client-
  side crash pages, sleeping free-tier deployments).
- G4: Detect claim-vs-repo signal mismatches (resume says React; repo
  is 92% HTML, no README, 8-month-old commits).
- G5: The whole app must FEEL premium and fast: sub-second navigation,
  no layout shift, animation that informs rather than decorates.
- G6: Run entirely within free-tier limits of every service used
  (Vercel Hobby, Gemini free tier, GitHub anonymous API).

## 3. NON-GOALS (HARD CUT LIST — do not implement, do not propose)

- ❌ No user accounts, login, signup, JWT, sessions, OAuth, cookies
- ❌ No database, no persistence of any user content, no analytics cookies
- ❌ No portfolio URL crawling, no manual link-paste mode (v1)
- ❌ No image/jpeg/png OCR input (DECIDED: removed — PDF and DOCX only)
- ❌ No scheduled re-checks, cron jobs, email notifications
- ❌ No admin panel, no dashboard for us
- ❌ No headless-browser rendering (Puppeteer/Playwright) of scanned links
- ❌ No "truth detection" wording anywhere — the product reports SIGNAL
  MISMATCHES, it never accuses anyone of lying
- New ideas discovered during build go to `v2.md`, never into v1 code.

---

## 4. TARGET USERS

- U1 "The Blind Applicant": applies everywhere, zero responses; needs to
  discover that demo links are silently dead.
- U2 "The Prepared Fresher": about to start applying; wants a pre-flight
  check before the first application.
- U3 "The Updater": just updated resume/portfolio; needs to verify
  nothing broke since the last version.
- (Secondary) Recruiters/curious visitors: can self-demo in 20 seconds,
  zero friction — this is a growth and portfolio-demo channel.

---

## 5. USER FLOW (exactly 3 screens)

**S1 — Landing + Upload (single screen, hero IS the tool)**
- Headline: "Your resume makes claims. This checks the proof."
- Sub-headline: "No login. No sign-up. Nothing saved. Ever."
- Primary interactive element: a drag-and-drop zone accepting .pdf/.docx
  (drop the file directly — no intermediate page, no confirmation modal).
- Secondary links: "How it works" (scroll anchor), "Privacy" (scroll
  anchor), GitHub repo link.

**S2 — Live Scan**
- Immediately after drop. Left column: extracted resume text with each
  detected link highlighted inline (color-coded by link type). Right
  column: result rows appearing one-by-one, streamed live as each check
  completes (spinner → ✅ / ⚠️ / ❌ / 🔒).
- Each row shows: link type badge, host, latency, verdict, one-line reason.
- A "Proof Score" ring fills as checks complete.

**S3 — Report Card**
- Proof Score (0–100) with ring visualization.
- Sections: Verified links / Repo signal matches & mismatches /
  Email checks / AI feedback.
- AI feedback card: recruiter's-eye summary (typed-in effect) +
  prioritized fix list ("Fix #1 first: your dead demo link is costing
  you interviews").
- Actions: "Download report (PDF via browser print)" and "Scan another."
- After navigation away, nothing persists server-side.

---

## 6. FUNCTIONAL REQUIREMENTS

### 6.1 Ingestion
- FR-1: Accept exactly two formats: .pdf and .docx. Max 5 MB, max 5 pages
  (PDF). Validate BEFORE any processing with Zod; on rejection show a
  specific, friendly message ("This file is too large — try a smaller PDF").
- FR-2: PDF extraction, dual-path:
  (a) PRIMARY: pdf.js — extract embedded hyperlink annotations + their
      anchor text (most reliable).
  (b) FALLBACK: pdf-parse/unpdf raw text → URL regex pass, with
      normalization that rejoins URLs broken across lines/spaces and
      de-obfuscates `name [at] domain dot com` style emails.
- FR-3: DOCX extraction via mammoth → text/HTML → same URL regex pass.
- FR-4: Classify every extracted item: EMAIL | GITHUB_REPO | LIVE_DEMO |
  PORTFOLIO | LINKEDIN | OTHER_SOCIAL | DOCS | UNKNOWN.
- FR-5: Deduplicate URLs (case-normalized, trailing-slash-insensitive).
- FR-6: If a URL was extracted by the fuzzy fallback pass, render it in
  an editable "Confirm these links" checklist before scanning proceeds.
  The user is the error-correction layer for messy extractions.
- FR-7: Extract project descriptions (text blocks near detected
  GITHUB_REPO/LIVE_DEMO links) for the claim-matching step.

### 6.2 Verification engine (ALL deterministic TypeScript — see §8 P2)
- FR-8: Every check enforces: `AbortSignal.timeout(5000)` — a link that
  doesn't respond in 5 s is "slow/unverified," never retried forever.
- FR-9: All links checked concurrently, capped at bounded concurrency of 6
  simultaneous fetches (Promise pool), so a 20-link resume stays far
  inside the serverless time budget.
- FR-10: Verdict state machine (exactly 5 states — nothing else exists):
  ✅ HEALTHY · ⚠️ WARNING · ❌ DEAD · 🔒 BOT_PROTECTED · ⏸️ UNVERIFIED
- FR-11: DEAD is reserved exclusively for confirmed signals:
  HTTP 404/410, DNS resolution failure, connection refused, TLS
  certificate outright invalid (expired/wrong-host).
- FR-12: BOT_PROTECTED for known walls: HTTP 999 (LinkedIn), 403/429 +
  Cloudflare/challenge markers in body or headers. Rendered as
  "🔒 Bot-protected — recruiter can open this fine; we can't."
- FR-13: UNVERIFIED for: 5s timeouts, 5xx, redirects exceeding 5 hops,
  ambiguous non-JSON error responses. Explain why, one line, plainly.
- FR-14: LIVE_DEMO "alive but broken" content inspection: fetch HTML,
  scan first ~50KB for common framework failure markers:
  "Application error", "client-side exception", "Internal Server Error",
  "This page could not be found", "Error: Unexpected", empty-root-div
  heuristics (`<div id="__next"></div>` or `<div id="root"></div>` with
  no meaningful content), and "paused/spending paused" host patterns for
  free-tier sleeping apps. 200 + failure-marker → ⚠️ WARNING
  ("Loads but looks broken to a visitor"), never ❌ (confident only
  when confident).
- FR-15: Requests to scanned sites use a browser-like User-Agent and
  standard Accept headers; per-host retry ONCE on transient network
  errors only (never on 403/429 — that's not transient, it's policy).
- FR-16: GITHUB_REPO checks via GitHub REST API (anonymous):
  repo exists (404?), `archived` flag, README presence, `pushed_at`
  age, primary language + language composition, repo size. ALSO check
  whether an embedded git.io/blob URL 404s.
- FR-17: EMAIL checks (no network): RFC-ish format validation + typo-
  domain detection (gmal.com→gmail.com, gmai.com, hotmial.com, yaho.com,
  outlok.com, etc.) via a small bundled dictionary. Low-effort, high-delight.
- FR-18: In-memory RAM cache (module-level Map, TTL 10 min) keyed by
  normalized URL for ALL external checks including GitHub API calls.
  RAM only — cleared on redeploy, never persisted. This multiplies the
  anonymous GitHub budget ~10x and absorbs repeat scans of the same file.
- FR-19: GitHub PAT (env var, server-side only, never shipped to client)
  attached to GitHub API calls → raises 60→5,000 req/hr. If GitHub still
  rate-limits or errors: repo checks degrade to ⏸️ UNVERIFIED with the
  reason shown. NEVER fabricate repo results.
- FR-20: In-memory per-IP rate limit: max 5 scans/hour/IP (Map with
  sliding window, ~20 lines). When exceeded: friendly "Take a break ☕ —
  try again in a bit." No database-backed rate limiting.

### 6.3 Claim-vs-repo matching
- FR-21: For each GITHUB_REPO with adjacent resume text, build a signal
  comparison: claimed technologies (extracted from text) vs. repo
  language composition; claimed project status ("actively building")
  vs. pushed_at recency (>6 months stale flag); claimed completeness
  vs. README presence. An LLM performs ONLY the text↔metadata association
  and phrasing (see §8 P2) — the metadata itself comes from deterministic
  API calls.
- FR-22: Output as ⚠️ SIGNAL MISMATCH cards with suggestion phrasing:
  "Repo shows 92% HTML/CSS while your resume claims React + Socket.io.
  Either this is the wrong repo, or the claim needs softening." Plus a
  positive mode: matching claims render as "✅ Claim backed by repo."

### 6.4 AI summary (bounded — see §8 P2)
- FR-23: Exactly ONE Gemini call per completed scan, made as a SECOND
  request after link checks finish (keeps each request short).
- FR-24: Input: structured check results JSON (NEVER the full resume text
  twice, cap payload ~4k tokens) + a truncated snippet of each fetched
  HTML for a second opinion on FR-14 ambiguity.
- FR-25: Output contract enforced by Zod: { summary_en, recruiter_view,
  prioritized_fixes: string[≤5], overall_tone }. Non-conforming output →
  retry once → then skip AI card entirely.
- FR-26: GRACEFUL DEGRADATION: if Gemini fails, is rate-limited, or times
  out (8 s budget), the report ships WITHOUT the AI card and everything
  else works. The AI is a bonus layer, never a blocker. Show:
  "AI summary unavailable right now — your checks are still 100% valid."

### 6.5 Report + export
- FR-27: Proof Score algorithm (documented, deterministic): weighted
  sum — confirmed-dead demo links heaviest penalty; repo signal
  mismatches medium; stale repos, missing READMEs medium-low;
  bot-protected/unverified count NEUTRAL (never penalize what we
  couldn't verify — this is a brand promise).
- FR-28: Downloadable report via browser-native print-to-PDF with a
  dedicated @media print stylesheet (clean, ink-friendly, no animations).
  No server-side PDF generation needed.

---

## 7. EDGE CASE REGISTER (must all be handled, each with defined behavior)

| # | Edge case | Required behavior |
|---|---|---|
| E1 | Canva/designer PDF: URLs shattered across lines/columns | Annotation path catches most; leftovers → FR-6 editable confirm list |
| E2 | Password-protected or corrupted PDF | Reject with specific message at FR-1 validation |
| E3 | Resume with ZERO links | "No links found — add project/demo links and rescan" screen; never render an empty report |
| E4 | Resume with 20+ links | Bounded concurrency handles it; show progress; AI call still second-request |
| E5 | Duplicate links in resume | Deduped (FR-5); shown once in report |
| E6 | Private GitHub repo linked | API 404 on a private repo ≡ 404 on deleted; message distinguishes: "May be private or deleted" ⏸️ |
| E7 | Repo renamed since resume written | GitHub 301 → follow to new location, report new URL as a fix suggestion |
| E8 | Scanned URL is a login-gated app (cookie wall) | Body heuristic detects login form → ⚠️ "Requires login — recruiters may bounce" |
| E9 | Malicious/scheme URLs (javascript:, data:, file:) | Zod URL validation rejects non-http(s) before any fetch |
| E10 | Redirect loops / chains > 5 | ⏸️ UNVERIFIED with reason |
| E11 | SSRF risk: resume contains internal URLs (localhost, 169.254.x, 192.168.x, *.internal) | BLOCKLIST at validation — never fetch private ranges. Hard security requirement. |
| E12 | Gemini returns malformed JSON | Zod contract → 1 retry → skip AI card (FR-25/26) |
| E13 | Gemini/checkout of free-tier quota exhausted mid-session | FR-26 degradation path |
| E14 | Two users scan identical resumes back-to-back | RAM cache serves identical results instantly (also a free perf win) |
| E15 | User uploads DOCX that is actually a renamed PDF | Content-sniff magic bytes, not extension; reject mismatches politely |
| E16 | Extremely long single line / minified resume text | Regex operates on normalized whitespace; cap extracted-link list at 50 with overflow note |

---

## 8. ARCHITECTURAL PRINCIPLES (P1 + P2 — binding)

**P1 — Serverless timeout & external blocks discipline.**
Checking many external URLs and inspecting bodies inside one serverless
request can hit latency limits or be blocked by anti-bot walls.
Implementation is mandatory: 5s hard abort per link (FR-8), bounded
concurrency 6 (FR-9), AI as separate second request (FR-23), and the
5-state verdict machine (FR-10..13) that reports "Unverified/Bot-
protected" honestly instead of over-promising deep rendering. No
headless browser anywhere in v1. The product under-promises and
over-verifies.

**P2 — Deterministic checks own the facts; the LLM owns the words.**
Status checks, GitHub metadata, and validation are pure TypeScript +
Zod, fully deterministic and free. Gemini is used strictly for (a)
bounded summarization and (b) text↔signal association in claim matching.
The LLM NEVER decides a link verdict, NEVER decides repo truth, and its
output is always Zod-validated with a skip-path on failure. This keeps
the app reliable and cheap: with AI entirely down, Inspecta still
functions at 95%.

---

## 9. TECH STACK (LOCKED — no substitutions, no additions without owner sign-off)

| Layer | Choice | Role |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | UI, server route handlers, streaming progress, Vercel deploy |
| Styling | Tailwind CSS | All styling, design tokens |
| Components | shadcn/ui (base kit) | Buttons, cards, dialogs, tooltips, print-safe primitives |
| Motion | Framer Motion | Screen transitions, scan-row reveals, score-ring fill. NO GSAP (one motion lib only). |
| Forms/state | React Hook Form + Zod | Upload validation; Zustand for scan→report session state (memory only) |
| PDF | pdf.js (annotations) + pdf-parse/unpdf (text fallback) | FR-2 dual path |
| DOCX | mammoth | FR-3 |
| External APIs | GitHub REST (PAT-backed), Gemini API (server-only) | FR-16/19, FR-23–26 |
| Testing | Vitest (engine unit tests) + Playwright (3 e2e journeys) | §12 |
| Hosting | Vercel Hobby | Fits free tier incl. function limits |
| License | MIT, LICENSE file day one | Authorship + attribution obligation |

Env vars (all server-side, `.env.local`, never NEXT_PUBLIC):
`GEMINI_API_KEY`, `GITHUB_TOKEN`.

---
Visual direction refined via Stitch mockups on 05 Dec 2026; exported mockups in /design folder are the source of truth for look, PRD governs behavior.
## 10. DESIGN SYSTEM (binding — the anti-"AI-generated look" rules)

**Aesthetic direction:** clean editorial/printshop, not startup-gradient.
The product's mental model is a VERIFIED DOCUMENT — let the design feel
like a precision instrument, not a landing-page template.

- ❌ FORBIDDEN: purple-gradient backgrounds, glowing/neon buttons,
  glassmorphism blur stacks, floating orbs, generic "AI SaaS" look,
  emoji-as-iconography, radial glow behind hero text.
- ✅ REQUIRED: flat solid surfaces, generous whitespace, strong type
  hierarchy, hairline rules/dividers, one accent color used sparingly
  (verdict colors do the talking: green/amber/red/gray).
- Palette spec: near-black ink text on warm paper-white background;
  one restrained accent (suggest deep forest/teal or oxblood — owner
  picks final hex at build); semantic verdict colors distinct from accent.
- Typography: two families max — a sharp grotesk for UI (Geist Sans or
  Inter, weights 400/500/600) + a quality serif or mono for the report
  card personality (suggest: Newsreader or JetBrains Mono for verdict
  data). Line-height ≥ 1.5 body; headline sizes on a strict modular scale;
  NO text below 14px.
- Motion rules: Framer Motion for entrance/transitions only; every
  animation ≤ 350ms, ease-out, and `prefers-reduced-motion` fully
  respected. NO parallax, NO scroll-jacking, NO infinite loops. Idle CPU
  ≈ 0 after animations settle.
- Reusable components: build on shadcn primitives; custom components
  (LinkResultRow, ProofScoreRing, ClaimMismatchCard, UploadZone) must be
  typed, prop-driven, and documented in a `components/README.md`.
- Responsive: flawless at 360px, 768px, 1024px, 1440px. Mobile scan
  screen becomes single-column stacked (progress list first, resume text
  collapsible below). Touch targets ≥ 44px.
- Accessibility: WCAG AA contrast, full keyboard flow (upload → scan →
  report → download), aria-live on streaming results, focus-visible rings,
  semantic landmarks. Print stylesheet strips color-dependence.
  
**Visual direction finalized via Stitch mockups (in /design folder — source of
truth for LOOK; PRD governs BEHAVIOR):**
- Match design/design.md and design/NOTES.md exactly for colors, background
  treatment, typography, and logo. Do not invent colors or fonts.
- Verdict colors stay semantic and separate: green = healthy, amber =
  warning, red = dead, gray = unverified/bot-protected — regardless of
  the brand palette.
- Light and dark themes, both verified on every screen.
---

## 11. PERFORMANCE & SEO (binding)

- Lighthouse targets: Performance ≥ 95, Accessibility ≥ 95, SEO 100.
- LCP < 1.5 s on landing (hero text + dropzone only; zero heavy assets).
- CLS < 0.05 throughout — streaming result rows reserve layout space.
- JS on landing < 200 KB gzipped: the upload page must NOT ship
  pdf.js/mammoth (they load server-side or lazily on demand).
- SEO: static-rendered landing with semantic HTML; meta title
  "Inspecta — Check if your resume links actually work"; OG/Twitter
  cards; JSON-LD SoftwareApplication; sitemap.xml; robots.txt.
- Public pages (landing, how-it-works, privacy) prerendered/static;
  only the scan API routes are dynamic.

---

## 12. TESTING (binding — "fully tested" means this)

- Unit (Vitest): URL extraction regex against a fixture bank of 10+
  real-world messy resumes (incl. Canva-layout, URL-split-across-lines,
  obfuscated emails, zero-link, 20+-link); verdict state machine (every
  FR-10 state reachable and provably unreachable-confused: e.g., 403
  never yields ❌); Proof Score algorithm; SSRF blocklist (E11) as a
  hard security test; email typo dictionary.
- Integration: mocked GitHub API (fresh/archived/deleted/rate-limited/
  renamed-301 fixtures); mocked Gemini (valid/malformed/timeout);
  RAM cache TTL behavior.
- E2E (Playwright): ① happy path drop→report→download on a fixture
  resume; ② broken-links resume shows correct mix of states; ③ oversized/
  wrong-type file rejection. Run against deployed preview URL.
- Manual QA gate before "done": scan 5 real resumes of friends on
  production; zero false ❌; every ⏸️/🔒 explains itself.

---

## 13. MILESTONES (4 weekends; acceptance criterion per milestone)

- M1 (Weekend 1): Repo live on Vercel from day one (empty shell deployed
  = motivational URL). Landing + upload + extraction working end-to-end
  with inline highlighted links + editable confirm list. AC: a real PDF
  and a real DOCX both extract ≥ 90% of links correctly.
- M2 (Weekend 2): Verification engine complete — verdict state machine,
  content inspection, GitHub checks, PAT, RAM cache, SSRF blocklist.
  AC: fixture-bank unit tests green; zero false ❌ on the QA resume set.
- M3 (Weekend 3): Live-scan screen + report card + Proof Score + print
  stylesheet + full responsive pass + accessibility pass. AC: Lighthouse
  ≥ 95/95/100 on landing; keyboard-complete flow.
- M4 (Weekend 4): Gemini summary + claim-vs-repo matching + rate limit +
  final deploy + demo on owner's own resume; repo README (vision + hard-
  parts story) + PROJECT_PLAN.md committed; LICENSE + first-commit
  authorship trail finalized. AC: full flow works with AI down
  (graceful), and the owner's own resume scores cleanly on production.

---

## 14. DEFINITION OF DONE (all must be true)

1. Deploy at a public URL; scans complete in < 30 s worst-case.
2. Every edge case in §7 has an implemented, tested behavior.
3. P1 and P2 verifiably enforced in code (point to the modules).
4. Privacy: grep-level proof that no user content is written anywhere
   persistent (no fs writes, no DB client, no cookies set).
5. Test suites green in CI (GitHub Actions: lint + unit + build).
6. Design-system rules §10 audited: no forbidden patterns shipped.
7. Owner's own resume scans live on production as the demo asset.