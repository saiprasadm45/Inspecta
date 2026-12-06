import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ReportWorkspace } from "@/components/ReportWorkspace";

export const metadata: Metadata = {
  title: "Audit Report — Inspecta",
  description: "Inspecta Proof Score, verified link report, GitHub repo signals, and AI feedback.",
  robots: { index: false, follow: false },
};

export default function ReportPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <ReportWorkspace />
      </main>
      <Footer />
    </div>
  );
}
