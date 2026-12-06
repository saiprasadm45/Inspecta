import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { buildSoftwareApplicationJsonLd, SITE_TITLE } from "@/lib/siteConfig";

describe("SEO metadata, sitemap, and robots", () => {
  it("exports PRD meta title and SoftwareApplication JSON-LD", () => {
    expect(SITE_TITLE).toBe("Inspecta — Check if your resume links actually work");
    const jsonLd = buildSoftwareApplicationJsonLd();
    expect(jsonLd["@type"]).toBe("SoftwareApplication");
    expect(jsonLd.name).toBe("Inspecta");
    expect(jsonLd.offers.price).toBe("0");
  });

  it("generates sitemap entries for public static pages and robots rules", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/upload"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/how-it-works"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/privacy"))).toBe(true);

    const robotsConfig = robots();
    expect(robotsConfig.sitemap).toContain("/sitemap.xml");
    expect(robotsConfig.rules).toMatchObject({
      userAgent: "*",
      allow: "/",
      disallow: "/api/",
    });
  });
});
