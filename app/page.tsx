import Link from "next/link";
import { Footer } from "@/components/Footer";
import { LandingSections } from "@/components/LandingSections";
import { Navbar } from "@/components/Navbar";
import { UploadWorkspace } from "@/components/UploadWorkspace";
import { buildSoftwareApplicationJsonLd } from "@/lib/siteConfig";

export default function Home() {
  const jsonLd = buildSoftwareApplicationJsonLd();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />
      <main id="main-content" className="flex-1">
        <section className="mx-auto w-full max-w-7xl px-4 pb-16 pt-12 sm:px-8 md:pb-24 md:pt-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-verified" aria-hidden="true" />
                <span className="font-mono text-xs font-medium text-accent-text">
                  No login. No sign-up. Nothing saved. Ever.
                </span>
              </div>

              <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-[44px] sm:leading-[52px]">
                Your resume makes claims. This checks the proof.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
                Inspect your resume links, verify your GitHub projects, and discover which claims
                actually hold up before a recruiter clicks them.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <a
                  href="#upload"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-6 py-2.5 font-mono text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
                >
                  Get Started
                </a>
                <Link
                  href="#privacy"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 font-mono text-sm font-medium text-foreground transition-colors duration-150 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
                >
                  Read Privacy Model
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6" id="upload">
              <div className="rounded-xl border border-border bg-surface p-6 sm:p-8">
                <UploadWorkspace />
              </div>
            </div>
          </div>
        </section>

        <LandingSections />
      </main>
      <Footer />
    </div>
  );
}
