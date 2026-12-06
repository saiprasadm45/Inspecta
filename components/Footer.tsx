import Link from "next/link";

export function Footer() {
  return (
    <footer className="no-print w-full border-t border-border bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row sm:px-8">
        <p className="text-center text-sm text-muted-foreground sm:text-left">
          © 2026 Inspecta. Privacy-first resume proof auditor.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 font-mono text-xs text-muted-foreground sm:gap-6">
          <Link
            href="/how-it-works"
            className="inline-flex min-h-[44px] items-center px-1 transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover rounded"
          >
            How it works
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-[44px] items-center px-1 transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover rounded"
          >
            Privacy
          </Link>
          <a
            href="https://github.com/saiprasadm45/Inspecta"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center px-1 transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover rounded"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
