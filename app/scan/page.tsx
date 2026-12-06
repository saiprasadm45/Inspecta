import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ScanWorkspace } from "@/components/ScanWorkspace";

export default function ScanPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">
        <ScanWorkspace />
      </main>
      <Footer />
    </div>
  );
}
