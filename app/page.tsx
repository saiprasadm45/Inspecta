import { Footer } from "@/components/Footer";
import { HeroLanding } from "@/components/HeroLanding";
import { LandingSections } from "@/components/LandingSections";
import { Navbar } from "@/components/Navbar";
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
        <HeroLanding />
        <LandingSections />
      </main>
      <Footer />
    </div>
  );
}
