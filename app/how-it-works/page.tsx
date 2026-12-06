import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "How It Works — Inspecta",
  description:
    "How Inspecta extracts resume links, verifies live demos and GitHub repos deterministically, and generates a Proof Score.",
};

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Dual-path extraction (PDF & DOCX)",
    body: "Inspecta reads embedded hyperlink annotations first for exact targets and anchor text, then runs a cleanup pass on plain text to recover line-wrapped URLs and obfuscated emails.",
  },
  {
    step: "02",
    title: "Confirm before scanning",
    body: "Any URL detected by fallback text matching is highlighted in an editable checklist so you can fix wrapping typos or remove extra links before verification begins.",
  },
  {
    step: "03",
    title: "Deterministic verification engine",
    body: "Links are checked concurrently with strict 5-second timeouts, SSRF protections, HTML shell inspection for 200-but-broken apps, GitHub metadata lookups, and offline email typo checks.",
  },
  {
    step: "04",
    title: "Proof Score & print-ready report",
    body: "Bot-protected and unverified links stay strictly neutral. You leave with an honest 0–100 Proof Score, repo signal checks, and a browser-printable report card.",
  },
] as const;

export default function HowItWorksPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 py-12 sm:px-8 sm:py-16">
        <div className="space-y-3">
          <p className="font-mono text-xs font-medium tracking-wider text-accent-text">
            METHODOLOGY
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            How Inspecta checks the proof
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Deterministic TypeScript checks establish the facts. Optional AI summarization only
            turns those verified signals into readable recruiter feedback.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {PIPELINE_STEPS.map((item) => (
            <article key={item.step} className="space-y-3 rounded-xl border border-border bg-card p-6">
              <span className="font-mono text-xs font-medium text-accent-text">{item.step}</span>
              <h2 className="font-display text-lg font-semibold text-foreground">{item.title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </article>
          ))}
        </div>

        <div>
          <Link
            href="/upload"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-6 py-2.5 font-mono text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
          >
            Inspect your resume
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
