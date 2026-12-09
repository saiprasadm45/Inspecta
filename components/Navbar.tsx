"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { VisitorCounter } from "@/components/VisitorCounter";
import { useScanStore } from "@/lib/scanStore";

export function Navbar({ showUploadCta = true }: { showUploadCta?: boolean }) {
  const { scanStatus, resetSession } = useScanStore();

  return (
    <header className="no-print sticky top-0 z-40 w-full border-b border-border bg-background">
      <nav
        aria-label="Primary Navigation"
        className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-8"
      >
        <div className="flex items-center gap-8">
          <Link
            href="/"
            onClick={() => resetSession()}
            className="flex min-h-[44px] items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover rounded-lg px-1"
          >
            <ShieldCheck className="h-5 w-5 text-accent-text" aria-hidden="true" />
            <span>Inspecta</span>
          </Link>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/how-it-works"
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
            >
              How it works
            </Link>
            <Link
              href="/privacy"
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
            >
              Privacy
            </Link>
            <a
              href="https://github.com/saiprasadm45/Inspecta"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
            >
              GitHub
            </a>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <VisitorCounter />
          <ThemeToggle />
          {showUploadCta ? (
            <Link
              href="/upload"
              onClick={() => {
                if (scanStatus === "complete") {
                  resetSession();
                }
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-3 py-2 font-mono text-xs font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover sm:px-4 sm:text-sm"
            >
              Upload Resume
            </Link>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
