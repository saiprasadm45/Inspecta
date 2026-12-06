import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { UploadWorkspace } from "@/components/UploadWorkspace";

export const metadata: Metadata = {
  title: "Upload Resume — Inspecta",
  description:
    "Drop a PDF or DOCX resume to extract links in memory and review them before scanning.",
};

export default function UploadPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar showUploadCta={false} />
      <main id="main-content" className="flex flex-1 flex-col items-center justify-center px-4 py-12 sm:px-8 sm:py-20">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center">
          <h1 className="mb-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-[44px] sm:leading-[52px]">
            Let&apos;s inspect your resume.
          </h1>
          <p className="mb-10 max-w-md text-base text-muted-foreground">
            Verify claims, citations, and links in memory with zero data retention.
          </p>
          <UploadWorkspace />
        </div>
      </main>
      <Footer />
    </div>
  );
}
