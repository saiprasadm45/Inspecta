export const SITE_TITLE = "Inspecta — Check if your resume links actually work";
export const SITE_DESCRIPTION =
  "Privacy-first resume proof auditor. Verify live demos, GitHub repositories, and contact emails in memory with zero data saved.";

export function getSiteUrl(): string {
  const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercelUrl) {
    return vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`;
  }
  return "https://inspecta.dev";
}

export const OG_COLORS = {
  background: "#0B0C0E",
  surface: "#16181D",
  border: "#262932",
  foreground: "#F4F3EF",
  muted: "#A1A1AA",
  accent: "#93D5AD",
  primary: "#2F6F4E",
} as const;

export function buildSoftwareApplicationJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Inspecta",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: siteUrl,
    description: SITE_DESCRIPTION,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}
