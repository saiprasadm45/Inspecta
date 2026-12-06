import { describe, expect, it } from "vitest";
import {
  PdfExtractionError,
  classifyLink,
  dedupeExtractedLinks,
  extractFromPdf,
  extractLinksFromText,
  normalizeTarget,
  normalizeTextForExtraction,
} from "@/lib/extraction";

/** Builds a valid PDF 1.4 binary in memory with optional text, link annotation, and page count. */
function buildTestPdf(options: {
  pages?: Array<{
    lines?: Array<{ text: string; x: number; y: number }>;
    links?: Array<{ uri: string; rect: [number, number, number, number] }>;
  }>;
}): Uint8Array {
  const pages = options.pages ?? [{ lines: [{ text: "Resume", x: 72, y: 720 }] }];
  const objects: string[] = [];

  // 1: Catalog, 2: Pages, 3: Font
  const pageObjectIds: number[] = [];
  let nextId = 4;

  const pageEntries: Array<{
    pageId: number;
    contentId: number;
    annotIds: number[];
    stream: string;
    links: Array<{ uri: string; rect: [number, number, number, number] }>;
  }> = [];

  for (const page of pages) {
    const pageId = nextId++;
    const contentId = nextId++;
    const annotIds: number[] = [];
    const links = page.links ?? [];
    for (let i = 0; i < links.length; i++) {
      annotIds.push(nextId++);
    }

    const textOps = (page.lines ?? [])
      .map((line) => {
        const escaped = line.text.replace(/[()\\]/g, "\\$&");
        return `BT /F1 12 Tf ${line.x} ${line.y} Td (${escaped}) Tj ET`;
      })
      .join("\n");

    pageObjectIds.push(pageId);
    pageEntries.push({ pageId, contentId, annotIds, stream: textOps, links });
  }

  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objects[2] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>`;
  objects[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`;

  for (const entry of pageEntries) {
    const annotsField =
      entry.annotIds.length > 0
        ? ` /Annots [${entry.annotIds.map((id) => `${id} 0 R`).join(" ")}]`
        : "";
    objects[entry.pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${entry.contentId} 0 R${annotsField} >>`;
    objects[entry.contentId] =
      `<< /Length ${Buffer.byteLength(entry.stream, "latin1")} >>\nstream\n${entry.stream}\nendstream`;

    entry.links.forEach((link, idx) => {
      const annotId = entry.annotIds[idx];
      const [x1, y1, x2, y2] = link.rect;
      objects[annotId] =
        `<< /Type /Annot /Subtype /Link /Rect [${x1} ${y1} ${x2} ${y2}] /Border [0 0 0] /A << /S /URI /URI (${link.uri}) >> >>`;
    });
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (let id = 1; id < objects.length; id++) {
    offsets[id] = Buffer.byteLength(pdf, "latin1");
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}

describe("normalizeTextForExtraction", () => {
  it("rejoins URLs wrapped across lines and spaces after scheme", () => {
    const messy = [
      "GitHub: https: //github.com/alice/",
      "awesome-project",
      "Demo: https://my-cool-",
      "app.vercel.",
      "app",
      "Visit https://example.com.",
      "Experience section",
      "https://www.linkedin.com/in/alice/",
      "Education",
      "Docs: https://docs.google.com/document/d/1",
    ].join("\n");

    const normalized = normalizeTextForExtraction(messy);
    expect(normalized).toContain("https://github.com/alice/awesome-project");
    expect(normalized).toContain("https://my-cool-app.vercel.app");
    expect(normalized).toContain("https://example.com.\nExperience section");
    expect(normalized).toContain("https://www.linkedin.com/in/alice/\nEducation");
    expect(normalized).toContain("https://www.linkedin.com/in/alice/\nEducation\nDocs: https://docs.google.com/document/d/1");
  });

  it("de-obfuscates emails without corrupting normal prose", () => {
    const text = [
      "Email: jane.doe [at] gmail [dot] com",
      "Alt: bob(at)outlook(dot)com",
      "Plain: alex at yahoo dot com",
      "Spaced: sam @ hotmail . com",
      "Worked at St. Louis Logistics",
    ].join("\n");

    const normalized = normalizeTextForExtraction(text);
    expect(normalized).toContain("jane.doe@gmail.com");
    expect(normalized).toContain("bob@outlook.com");
    expect(normalized).toContain("alex@yahoo.com");
    expect(normalized).toContain("sam@hotmail.com");
    expect(normalized).toContain("Worked at St. Louis Logistics");
  });
});

describe("extractLinksFromText", () => {
  it("extracts links, ignores tech stack tokens, and strips trailing punctuation", () => {
    const resumeText = `
      Alex Rivera — Full Stack Engineer
      Built with Next.js, Node.js, React.js, Three.js, and Socket.io.
      Email: alex [at] gmail [dot] com
      GitHub: github.com/alexrivera/realtime-chat,
      Live Demo: (https://realtime-chat.vercel.app/).
      Wiki: https://en.wikipedia.org/wiki/WebSocket_(protocol).
      LinkedIn: https://www.linkedin.com/in/alexrivera/
      Docs: https://docs.google.com/document/d/123
      Profile: https://github.com/alexrivera
    `;

    const links = extractLinksFromText(resumeText);
    const urls = links.map((l) => l.url);

    expect(urls).toEqual([
      "https://realtime-chat.vercel.app",
      "https://en.wikipedia.org/wiki/WebSocket_(protocol)",
      "https://www.linkedin.com/in/alexrivera",
      "https://docs.google.com/document/d/123",
      "https://github.com/alexrivera",
      "mailto:alex@gmail.com",
      "https://github.com/alexrivera/realtime-chat",
    ]);

    expect(links.every((l) => l.extractedFrom === "regex" && l.needsConfirmation)).toBe(true);
    expect(links.find((l) => l.url === "mailto:alex@gmail.com")?.linkType).toBe("EMAIL");
    expect(links.find((l) => l.url.includes("realtime-chat.vercel.app"))?.linkType).toBe("LIVE_DEMO");
    expect(links.find((l) => l.url.includes("github.com/alexrivera/realtime-chat"))?.linkType).toBe("GITHUB_REPO");
    expect(links.find((l) => l.url === "https://github.com/alexrivera")?.linkType).toBe("OTHER_SOCIAL");
    expect(links.find((l) => l.url.includes("linkedin.com"))?.linkType).toBe("LINKEDIN");
    expect(links.find((l) => l.url.includes("docs.google.com"))?.linkType).toBe("DOCS");
  });

  it("returns empty array for zero-link resume text", () => {
    const links = extractLinksFromText("John Doe\nSoftware Engineer\nB.S. Computer Science");
    expect(links).toEqual([]);
  });

  it("rejects unsafe non-http(s) schemes", () => {
    expect(normalizeTarget("javascript:alert(1)")).toBeNull();
    expect(normalizeTarget("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(normalizeTarget("file:///etc/passwd")).toBeNull();

    const links = extractLinksFromText(
      "Ignore javascript:alert(1) and file:///etc/passwd and data:text/plain,hi",
    );
    expect(links).toEqual([]);
  });
});

describe("dedupeExtractedLinks and classifyLink", () => {
  it("deduplicates case-insensitively and trailing-slash-insensitively, preferring annotations", () => {
    const deduped = dedupeExtractedLinks([
      {
        id: "r1",
        url: "https://github.com/Alice/Demo/",
        rawUrl: "https://github.com/Alice/Demo/",
        host: "github.com",
        linkType: "GITHUB_REPO",
        extractedFrom: "regex",
        needsConfirmation: true,
        contextText: "Built with React and TypeScript",
      },
      {
        id: "a1",
        url: "https://GitHub.com/alice/demo",
        rawUrl: "https://GitHub.com/alice/demo",
        host: "github.com",
        linkType: "GITHUB_REPO",
        extractedFrom: "annotation",
        needsConfirmation: false,
        anchorText: "Demo Repo",
      },
    ]);

    expect(deduped).toHaveLength(1);
    expect(deduped[0].extractedFrom).toBe("annotation");
    expect(deduped[0].needsConfirmation).toBe(false);
    expect(deduped[0].anchorText).toBe("Demo Repo");
    expect(deduped[0].contextText).toBe("Built with React and TypeScript");
  });

  it("classifies remaining LinkTypes cleanly", () => {
    expect(classifyLink("https://alice.carrd.co")).toBe("PORTFOLIO");
    expect(classifyLink("https://alice.dev", { anchorText: "Portfolio" })).toBe("PORTFOLIO");
    expect(classifyLink("https://customsite.org/projects/123")).toBe("UNKNOWN");
    expect(classifyLink("https://customsite.org/projects/123", { contextText: "Live demo here" })).toBe("LIVE_DEMO");
    expect(classifyLink("https://leetcode.com/u/alice")).toBe("OTHER_SOCIAL");
  });
});

describe("extractFromPdf", () => {
  it("extracts embedded link annotations with anchor text and merges fallback regex links", async () => {
    const pdfBytes = buildTestPdf({
      pages: [
        {
          lines: [
            { text: "View Demo", x: 72, y: 720 },
            { text: "Built a fast app. Repo: github.com/alice/fast-app", x: 72, y: 690 },
          ],
          links: [
            {
              uri: "https://fast-app.vercel.app/",
              rect: [70, 715, 160, 735],
            },
          ],
        },
      ],
    });

    const result = await extractFromPdf(pdfBytes);
    expect(result.pageCount).toBe(1);
    expect(result.truncatedLinkCount).toBe(0);
    expect(result.links).toHaveLength(2);

    const demo = result.links.find((l) => l.url === "https://fast-app.vercel.app");
    expect(demo).toMatchObject({
      extractedFrom: "annotation",
      needsConfirmation: false,
      anchorText: "View Demo",
      linkType: "LIVE_DEMO",
    });

    const repo = result.links.find((l) => l.url === "https://github.com/alice/fast-app");
    expect(repo).toMatchObject({
      extractedFrom: "regex",
      needsConfirmation: true,
      linkType: "GITHUB_REPO",
    });
  });

  it("caps extracted links at 50 and reports truncatedLinkCount", async () => {
    const lines = Array.from({ length: 60 }, (_, idx) => ({
      text: `https://project-${idx + 1}.vercel.app`,
      x: 72,
      y: 740 - idx * 10,
    }));
    const pdfBytes = buildTestPdf({ pages: [{ lines }] });

    const result = await extractFromPdf(pdfBytes);
    expect(result.links).toHaveLength(50);
    expect(result.truncatedLinkCount).toBe(10);
  });

  it("rejects empty, non-PDF, corrupted, and >5 page PDFs with friendly errors", async () => {
    await expect(extractFromPdf(new Uint8Array())).rejects.toMatchObject({
      code: "EMPTY_FILE",
    });

    await expect(
      extractFromPdf(new TextEncoder().encode("PK\x03\x04not-a-pdf")),
    ).rejects.toMatchObject({
      code: "NOT_A_PDF",
    });

    await expect(
      extractFromPdf(new TextEncoder().encode("%PDF-1.4\ncorrupted-body")),
    ).rejects.toBeInstanceOf(PdfExtractionError);

    const sixPages = buildTestPdf({
      pages: Array.from({ length: 6 }, (_, i) => ({
        lines: [{ text: `Page ${i + 1}`, x: 72, y: 720 }],
      })),
    });

    await expect(extractFromPdf(sixPages)).rejects.toMatchObject({
      code: "TOO_MANY_PAGES",
    });
  });
});
