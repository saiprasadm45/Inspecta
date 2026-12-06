"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Sparkles, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { UploadWorkspace } from "@/components/UploadWorkspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useScanStore } from "@/lib/scanStore";

const HERO_PILLARS = [
  "Extracts embedded PDF hyperlinks & text URLs in RAM",
  "Checks live deployments, GitHub commits, READMEs & email syntax",
  "Never penalizes LinkedIn or Cloudflare bot walls in Proof Score",
] as const;

const PREVIEW_TELEMETRY = [
  { label: "github.com/alex/proof-api", meta: "TypeScript · README · Active", tone: "verified" as const, status: "Verified" },
  { label: "proof-api.vercel.app", meta: "200 OK · Live DOM check", tone: "verified" as const, status: "Verified" },
  { label: "linkedin.com/in/alex", meta: "HTTP 999 · Neutral score", tone: "neutral" as const, status: "Bot-protected" },
  { label: "old-demo.herokuapp.com", meta: "Sleeping app detected", tone: "warning" as const, status: "Warning" },
] as const;

export function HeroLanding() {
  const prefersReducedMotion = useReducedMotion();
  const { fileName, scanStatus, resetSession } = useScanStore();
  const hasActiveDraft = Boolean(fileName && scanStatus !== "complete");
  const [uploadExpanded, setUploadExpanded] = useState(hasActiveDraft);
  const uploadSectionRef = useRef<HTMLDivElement>(null);

  const isUploadOpen = uploadExpanded || hasActiveDraft;
  const duration = prefersReducedMotion ? 0 : 0.28;

  useEffect(() => {
    if (isUploadOpen) {
      uploadSectionRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }, [isUploadOpen, prefersReducedMotion]);

  function handleGetStarted() {
    if (scanStatus === "complete") {
      resetSession();
    }
    setUploadExpanded(true);
    window.setTimeout(() => {
      uploadSectionRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "center",
      });
    }, 60);
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pb-16 pt-12 sm:px-8 md:pb-24 md:pt-20">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration, ease: "easeOut" }}
          className="space-y-7 lg:col-span-7"
        >
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-verified" aria-hidden="true" />
            <span className="font-mono text-xs font-medium text-accent-text">
              Zero retention · In-memory audit · No account required
            </span>
          </div>

          <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
            Your resume makes claims. Inspecta verifies every piece of proof.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Before a hiring manager or recruiter clicks a broken portfolio link, Inspecta extracts
            every hyperlink from your PDF or DOCX in memory, checks live deployments for hidden
            runtime errors, audits linked GitHub repositories against your claimed stack, and
            streams a recruiter-ready Proof Score report.
          </p>

          <ul className="space-y-2.5 text-sm text-foreground">
            {HERO_PILLARS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Button
              className="px-6 py-3"
              onClick={handleGetStarted}
              aria-expanded={isUploadOpen}
              aria-controls="upload"
            >
              <span>{isUploadOpen ? "Upload Section Open" : "Get Started"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <Link
              href="/how-it-works"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 font-mono text-sm font-medium text-foreground transition-colors duration-150 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
            >
              How It Works
            </Link>

            <Link
              href="#privacy"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 py-2 font-mono text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
            >
              Read Privacy Model
            </Link>
          </div>
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration, delay: prefersReducedMotion ? 0 : 0.06, ease: "easeOut" }}
          className="lg:col-span-5"
        >
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-accent-text" aria-hidden="true" />
                <span className="font-mono text-xs font-medium text-foreground">
                  LIVE VERIFICATION PIPELINE
                </span>
              </div>
              <Badge tone="verified">Deterministic</Badge>
            </div>

            <div className="divide-y divide-border">
              {PREVIEW_TELEMETRY.map((row, idx) => (
                <motion.div
                  key={row.label}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.22,
                    delay: prefersReducedMotion ? 0 : 0.08 + idx * 0.05,
                    ease: "easeOut",
                  }}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-foreground">
                      {row.label}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{row.meta}</p>
                  </div>
                  <Badge tone={row.tone}>{row.status}</Badge>
                </motion.div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-surface px-5 py-3 font-mono text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                <span>RAM-only · 5s timeout</span>
              </span>
              <span className="flex items-center gap-1.5 text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                <span>Streaming AI</span>
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      <AnimatePresence initial={false}>
        {isUploadOpen ? (
          <motion.div
            id="upload"
            ref={uploadSectionRef}
            key="home-upload-section"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 8 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: "easeOut" }}
            className="mx-auto mt-14 max-w-2xl"
          >
            <div className="rounded-xl border border-border bg-surface p-6 sm:p-8">
              <div className="mb-5 flex items-center justify-between gap-3 border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-accent-text" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-lg font-semibold text-foreground">
                      Start Your Resume Audit
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Upload a PDF or DOCX to extract and confirm links before scanning.
                    </p>
                  </div>
                </div>
                {!hasActiveDraft ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setUploadExpanded(false)}
                    aria-label="Close upload section"
                  >
                    Close
                  </Button>
                ) : null}
              </div>

              <UploadWorkspace />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
