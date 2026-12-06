import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ScanWorkspace } from "@/components/ScanWorkspace";

export const metadata: Metadata = {
  title: "Live Verification — Inspecta",
  description: "Live streaming verification of resume links, GitHub repositories, and emails.",
  robots: { index: false, follow: false },
};

export default function ScanPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">
        <ScanWorkspace />
      </main>
      <Footer />
    </div>
  );
}
