<div align="center">

# Inspecta

**Your resume makes claims. Inspecta checks the proof — with zero database.**

A privacy-first, zero-retention resume proof auditor that extracts links, verifies live deployments, inspects GitHub repositories against claimed stacks, and streams a recruiter-grade audit report.

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Zod](https://img.shields.io/badge/Zod-4-3E67B1?style=flat-square&logo=zod&logoColor=white)](https://zod.io/)
[![Vitest](https://img.shields.io/badge/Vitest-4-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev/)

<br />

![Inspecta — Zero-Database Resume Proof Auditor](public/hero-preview.jpg)

</div>

---

## Why Inspecta? (The Problem It Solves)

Candidates routinely send resumes containing links that silently hurt their chances:

- **Broken or paused demos:** Free-tier deployments (Vercel, Render, Railway, Heroku) go to sleep, hit spending limits, or render HTTP `200 OK` blank client-side error shells (`Application error`, empty `#root` / `#__next` shells).
- **Stale, empty, or mislinked GitHub repositories:** Renamed repos, missing `README.md` files, 404 `/blob/` deep links, or tech stacks claimed on the resume that don't match repository language telemetry.
- **Line-wrapped & obfuscated PDF URLs:** Multi-column or Canva-exported PDFs shatter URLs across lines or embed hidden Unicode whitespace characters (`\u200B`), breaking clickthroughs.
- **Silent email typos:** `gmal.com`, `hotmial.com`, or malformed `mailto:` addresses that prevent interview callbacks.
- **Privacy reluctance:** Job seekers rightly refuse to upload personal resumes into SaaS tools that store files, require sign-ups, or feed CVs into training pipelines.

**Inspecta solves this deterministically in memory** — giving candidates an honest pre-flight audit in seconds with **no database, no accounts, no file persistence, and no tracking cookies**.

---

## Core Design Principle: Facts From Code, Words From AI

1. **Verdicts are 100% deterministic TypeScript.** An LLM never decides whether a URL is alive, dead, bot-protected, or valid.
2. **Honest 5-state verdict model.** Ambiguous responses are never falsely labeled broken:

| Verdict | When Assigned | Proof Score Impact |
|---|---|---|
| **Verified (`HEALTHY`)** | HTTP `2xx` with healthy visible content, active public GitHub repo with README, valid email syntax | Full pass (0 penalty) |
| **Warning (`WARNING`)** | HTTP `200` broken/paused/empty shell or login wall, renamed/archived/empty GitHub repo, missing README, email domain typo | Weighted penalty |
| **Dead (`DEAD`)** | Confirmed `HTTP 404`/`410`, DNS resolution failure, connection refused, expired/invalid TLS cert, or 404 GitHub `/blob/` link | Heavy penalty |
| **Bot-protected (`BOT_PROTECTED`)** | LinkedIn `HTTP 999`, Cloudflare/Vercel challenge (`403`/`429` + challenge headers/body) | **Strictly Neutral (0 penalty)** |
| **Unverified (`UNVERIFIED`)** | 5s timeouts, `5xx`, `>5` redirect hops, private/deleted GitHub 404, rate limits, SSRF-blocked ranges | **Strictly Neutral (0 penalty)** |

3. **AI is a streaming bonus layer.** Gemini streams recruiter-perspective commentary (`summary_en`, `recruiter_view`, `prioritized_fixes`, `overall_tone`) chunk-by-chunk over NDJSON from structured check metadata (never raw full resume text) and degrades gracefully if unavailable.

---

## How It Works (Architecture & Data Flow)

```mermaid
flowchart LR
    A["/upload<br/>PDF / DOCX (&le;5 MB)"] -->|multipart/form-data| B["POST /api/extract<br/>Magic-byte + Dual Extraction"]
    B -->|Extracted Links & Context| C["Confirm Checklist<br/>Edit / Fix Wrapped URLs"]
    C -->|Confirmed Links JSON| D["POST /api/scan<br/>NDJSON Stream (Pool=6, 5s Timeout)"]
    D -->|GitHub REST API| E["Repo Metadata<br/>& Claim Matching"]
    D -->|Manual Redirect + SSRF Guard| F["Live Demo HTML<br/>DOM & Status Inspection"]
    D -->|ScanResult + Proof Score| G["/report<br/>Audit Card & Print-to-PDF"]
    G -->|NDJSON Stream| H["POST /api/summary<br/>Gemini SSE Streaming"]
```

1. **Upload & Validation (`/upload` → `POST /api/extract`):**
   - Validates extension/MIME (`.pdf` / `.docx`), file size (`<= 5 MB`), PDF page cap (`<= 5` pages), and actual file magic bytes (`%PDF-` vs `PK\x03\x04`), catching renamed/spoofed files.
   - Dual-path PDF parsing extracts embedded link annotations via `pdfjs-dist` + fallback normalized text regex (`unpdf` / `mammoth` for DOCX), stripping zero-width whitespace and rejoining line-wrapped URLs.
   - Evaluates document relevance (`assessDocumentRelevance`) to warn on unrelated PDFs or block empty/image-only uploads before scanning.
2. **Human-in-the-Loop Confirmation:**
   - Displays all extracted targets in an editable checklist (`ConfirmLinksList`) so users can fix fuzzy wraps or exclude personal links before any network request is made.
3. **Concurrent Live Verification (`/scan` → `POST /api/scan`):**
   - Streams results over `application/x-ndjson` using a bounded concurrency pool (`6` workers) and strict `5s` per-check timeouts (including DNS lookup timeouts).
   - Evaluates live pages (`50 KB` bounded HTML read) for framework runtime errors, sleeping hosts, empty SPA shells, and login walls.
   - Matches resume claim context against GitHub language percentages (`matchRepoClaims`) and computes the deterministic **Proof Score (0–100)**.
4. **Report Card & Streaming AI Feedback (`/report` → `POST /api/summary`):**
   - Renders the Proof Score ring, link breakdown table, GitHub repository insights, claim-vs-repo alignment cards, and email audit.
   - Streams structured AI summary chunks live from Gemini (`:streamGenerateContent?alt=sse` → NDJSON chunks) with strict Zod output validation and clean print-to-PDF export (`@media print`).

---

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Framework** | ![Next.js](https://img.shields.io/badge/Next.js_16.5-000000?style=flat-square&logo=nextdotjs&logoColor=white) App Router | SSR pages, Turbopack bundling, streaming NDJSON Route Handlers |
| **Language** | ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white) | Strict static typing across client & verification engine |
| **Styling & UI** | ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) + Lucide Icons | Semantic CSS variable tokens (`light`/`dark`), accessible `@media print` styles |
| **Motion** | ![Framer Motion](https://img.shields.io/badge/Framer_Motion-15-0055FF?style=flat-square&logo=framer&logoColor=white) | Sub-350ms UI transitions honoring `prefers-reduced-motion` |
| **Validation & Forms** | ![Zod](https://img.shields.io/badge/Zod-4-3E67B1?style=flat-square&logo=zod&logoColor=white) + React Hook Form | File validation, URL sanitization, API & LLM JSON schema enforcement |
| **State** | Zustand (Memory-only) | Ephemeral client store cleared on tab close or reset |
| **Document Parsing** | `pdfjs-dist` · `unpdf` · `mammoth` | In-memory PDF annotation/text & DOCX extraction |
| **AI Summary** | ![Google Gemini](https://img.shields.io/badge/Gemini_API-Flash-4285F4?style=flat-square&logo=googlegemini&logoColor=white) | Bounded, streaming recruiter feedback with model auto-discovery & fallback |
| **Testing** | ![Vitest](https://img.shields.io/badge/Vitest-4-6E9F18?style=flat-square&logo=vitest&logoColor=white) + ![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white) | 80 unit/integration tests + 7 full Chromium E2E journeys |

---

## Security & Privacy Architecture

Inspecta is built to protect both **user resume data** and **server credentials**:

- **Zero Server Persistence & Zero Cookies:** No database, no filesystem writes, no user accounts, and no `document.cookie` / server `cookies()`. Session state lives strictly in browser RAM (`useScanStore`) and resets on tab close, navigation home, or `"Scan new resume"`. Theme preference uses only `localStorage["inspecta-theme"]`.
- **Zero Client Secret Exposure:** `GEMINI_API_KEY` and `GITHUB_TOKEN` are accessed exclusively through server-guarded [lib/env.ts](lib/env.ts) (throws immediately if imported in a browser context), never prefixed with `NEXT_PUBLIC_`, never logged, and never sent in query parameters or client payloads.
- **SSRF & Redirect Defense ([lib/ssrf.ts](lib/ssrf.ts)):** Blocks `localhost`, `.internal`, `.local`, loopback (`127.0.0.1`, `::1`), link-local/cloud metadata (`169.254.169.254`), and all RFC 1918 / IPv6 ULA private ranges — re-validating resolved DNS records and every manual redirect hop (`<= 5` hops).
- **Minimal Payload to Gemini:** `/api/summary` sends only structured check metadata and truncated public demo HTML snippets (`<= 350` chars per link) — never raw full resume text.
- **RAM Cache Context Stripping:** The 10-minute in-memory URL verdict cache strips resume-specific context (`anchorText`, `contextText`, `rawUrl`) before storing, retaining only public URL availability facts.
- **HTTP Security & Rate Limiting:** All responses enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-DNS-Prefetch-Control: off`, and strict `Permissions-Policy`; all `/api/*` routes enforce `Cache-Control: no-store` plus per-IP sliding-window rate limits on `/api/extract`, `/api/scan`, and `/api/summary`.

---

## Installation & Local Setup

### Prerequisites

- **Node.js** `20+` (tested on `v22.x`)
- **npm** `10+`

### 1. Clone & Install

```bash
git clone https://github.com/saiprasadm45/Inspecta.git
cd Inspecta
npm install
```

### 2. Configure Environment Variables

Create `.env.local` in the project root (never commit this file — it is ignored by `.gitignore`):

```bash
# Required for live streaming AI feedback on /report
# (App still works 100% deterministically without it)
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: raises GitHub REST API rate limit from 60 req/hr to 5,000 req/hr
GITHUB_TOKEN=your_github_personal_access_token_here
```

### 3. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Usage & Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server (`http://localhost:3000`) |
| `npm run build` | Run TypeScript check and build production bundle |
| `npm run start` | Serve production build |
| `npm run lint` | Run ESLint across the repository |
| `npx tsc --noEmit` | Run strict TypeScript typecheck |
| `npm test` | Run Vitest unit & route integration suite (`80` tests) |
| `npm run test:e2e` | Run Playwright E2E Chromium suite against production server |

### Walkthrough

1. Click **Get Started** on `/` (or **Upload Resume** in the navbar) to open `/upload`.
2. Drop a `.pdf` (`<= 5 MB`, `<= 5` pages) or `.docx` (`<= 5 MB`) resume.
3. Review extracted links in **Confirm these links**, fix any wrapped URLs inline, and click **Confirm N links**.
4. Watch concurrent link checks stream live on `/scan`, then open **View Report Card** (`/report`).
5. Review deterministic verdicts, repository claim-matching, and live-streamed AI feedback, then **Download report (PDF)**, **Rescan same resume**, **Scan new resume**, or return **Back to home**.

---

## Project Structure

```text
app/
  page.tsx                 # Homepage landing hero + capabilities
  upload/page.tsx          # Dedicated upload & link confirmation route
  scan/page.tsx            # Live streaming verification route
  report/page.tsx          # Final Proof Score & print-ready report route
  how-it-works/page.tsx    # Deterministic verification explainer
  privacy/page.tsx         # Zero-retention privacy & security model
  api/
    extract/route.ts       # In-memory PDF/DOCX extraction + magic-byte validation
    scan/route.ts          # NDJSON streaming verification engine
    summary/route.ts       # NDJSON streaming / JSON Gemini recruiter summary
components/                # UI primitives, HeroLanding, UploadWorkspace, ScanWorkspace, ReportWorkspace
lib/                       # Extraction, SSRF guard, verdict state machine, claim matcher, Proof Score, streaming
e2e/                       # Playwright Chromium end-to-end specs
docs/                      # Documentation media assets
```

---

## Future Implementation Roadmap (v2)

Planned enhancements tracked in [v2.md](v2.md) (intentionally out of v1 scope):

- **Base64 shareable report links:** Stateless, client-encoded report snapshots shareable via URL fragment without server storage.
- **Weekly re-checks / cron:** Optional scheduled monitoring for portfolio and demo link uptime regressions.
- **Portfolio deep-crawl:** Multi-page sub-route crawling beyond the root portfolio landing page.
- **Verified badge embed:** Embeddable Proof Score status badges for portfolios and GitHub profile READMEs.
- **Image (OCR) resumes:** Optical character recognition support for scanned image-only PDFs and screenshots (v1 intentionally restricts input to text-selectable `.pdf` and `.docx`).

---

## Contributing

Contributions, bug reports, and feature ideas are warmly welcome! Whether it's improving URL extraction edge cases, refining verdict heuristics, or helping build items from the v2 roadmap:

1. Fork the repository and create a feature branch (`git checkout -b feat/your-improvement`).
2. Keep changes scoped, preserve zero-retention privacy guarantees, and add tests where appropriate.
3. Run the verification suite before opening a PR:
   ```bash
   npx tsc --noEmit && npm run lint && npm test && npm run test:e2e
   ```
4. Open a Pull Request describing the motivation and behavior change.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for full details.

---

<div align="center">

**Thank you for checking out Inspecta.**  
If Inspecta helped catch a broken link before your next application, consider giving the repo a star or opening a PR!

</div>

