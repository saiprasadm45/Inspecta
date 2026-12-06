import { CheckCircle2, Shield } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Privacy Model — Inspecta",
  description:
    "Inspecta parses resumes ephemerally in memory with zero database writes, zero file storage, and zero tracking cookies.",
};

const GUARANTEES = [
  {
    title: "No database or file persistence",
    detail: "Uploaded PDF and DOCX files are parsed in memory and discarded when the request ends.",
  },
  {
    title: "No accounts or tracking cookies",
    detail: "Zero sign-ups, zero session cookies, and zero third-party analytics pixels.",
  },
  {
    title: "SSRF and scheme protection",
    detail: "Private network ranges, metadata endpoints, and non-HTTP schemes are blocked before fetching.",
  },
  {
    title: "Honest ambiguity",
    detail: "Bot-protected or timed-out links are never marked dead and never penalize your Proof Score.",
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 py-12 sm:px-8 sm:py-16">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-medium tracking-wider text-accent-text">
            <Shield className="h-4 w-4" aria-hidden="true" />
            <span>ZERO-RETENTION ARCHITECTURE</span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Parsed in memory. Never stored.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Resumes contain personal contact details and career history. Inspecta runs one
            stateless pipeline—parse, verify, summarize, render, discard.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {GUARANTEES.map((item) => (
            <article key={item.title} className="space-y-2.5 rounded-xl border border-border bg-card p-6">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">{item.title}</h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
            </article>
          ))}
        </div>

        <div>
          <Link
            href="/upload"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-6 py-2.5 font-mono text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
          >
            Start a private scan
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
