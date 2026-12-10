"use client";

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
            <svg xmlns="http://www.w3.org/2000/svg"
                 viewBox="0 0 580 120"
                 width="160">

              <title>Inspecta</title>

              <g transform="translate(12 10)">
                <path d="M4 9H55L44 21H22V39H11V21H4Z"
                      fill="var(--logo-bracket)"/>

                <path d="M11 47H22V65H44L55 77H4V65H11Z"
                      fill="var(--logo-bracket)"/>

                <path d="M31 21H43V65H31Z"
                      fill="var(--logo-accent)"/>

                <path d="M22 39H31V47H22Z"
                      fill="var(--logo-accent)"/>
              </g>

              <text x="67" y="85"
                    fontFamily="Inter, Helvetica, Arial, sans-serif"
                    fontSize="77"
                    fontWeight="700"
                    letterSpacing="-1"
                    fill="var(--logo-wordmark)">nspecta</text>

            </svg>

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
