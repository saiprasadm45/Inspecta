import { expect, test } from "@playwright/test";
import { buildSyntheticPdf, mockScanAndSummaryRoutes } from "./helpers";

test.describe("Inspecta end-to-end journeys", () => {
  test("happy path: upload resume, confirm links, live scan, report, and print download", async ({
    page,
  }) => {
    const happyPdf = buildSyntheticPdf([
      {
        lines: [
          { text: "Alex Rivera - Full-Stack Engineer", x: 72, y: 740 },
          { text: "Built with TypeScript, React, and Next.js", x: 72, y: 710 },
          { text: "Email: alex.rivera@example.com", x: 72, y: 680 },
          { text: "GitHub: https://github.com/alexrivera/proof-api", x: 72, y: 650 },
          { text: "Live Demo: https://proof-api.vercel.app", x: 72, y: 620 },
        ],
      },
    ]);

    await mockScanAndSummaryRoutes(page, {
      proofScore: 100,
      templatesByHost: {
        "example.com": {
          verdict: "HEALTHY",
          reason: "Valid email syntax and reachable mail domain.",
        },
        "github.com": {
          verdict: "HEALTHY",
          reason: "Public repository verified with README and recent commits.",
          httpStatus: 200,
          repoMeta: {
            fullName: "alexrivera/proof-api",
            archived: false,
            hasReadme: true,
            pushedAt: "2026-11-20T00:00:00Z",
            primaryLanguage: "TypeScript",
            languages: { TypeScript: 100 },
            sizeKb: 412,
          },
        },
        "proof-api.vercel.app": {
          verdict: "HEALTHY",
          reason: "HTTP 200 live demo responding cleanly.",
          httpStatus: 200,
        },
      },
      claimMatches: [
        {
          repoUrl: "https://github.com/alexrivera/proof-api",
          status: "MATCH",
          claimedTech: ["TypeScript"],
          repoLanguages: { TypeScript: 100 },
          message: "Repository languages match claimed TypeScript stack.",
        },
      ],
      summaryResponse: {
        aiSummary: {
          summary_en: "All three resume links and claims verified cleanly with strong technical proof.",
          recruiter_view: "Recruiters can immediately inspect the live deployment and TypeScript source.",
          prioritized_fixes: ["Keep adding unit coverage badges to project READMEs."],
          overall_tone: "Strong proof signal",
        },
      },
    });

    await page.addInitScript(() => {
      (window as unknown as { __printCalls: number }).__printCalls = 0;
      window.print = () => {
        (window as unknown as { __printCalls: number }).__printCalls += 1;
      };
    });

    await page.goto("/upload");
    await page.locator('input[type="file"]').setInputFiles({
      name: "alex-rivera-resume.pdf",
      mimeType: "application/pdf",
      buffer: happyPdf,
    });

    await expect(page.getByText("alex-rivera-resume.pdf")).toBeVisible();
    await page.getByRole("button", { name: /continue to review/i }).click();

    await expect(page.getByRole("heading", { name: "Confirm these links" })).toBeVisible();
    await page.getByRole("button", { name: /confirm 3 links/i }).click();

    await expect(page).toHaveURL(/\/scan$/);
    const feed = page.getByRole("complementary", { name: "Live Verification Feed" });
    await expect(feed).toBeVisible();
    await expect(page.getByText("Proof Score Ready")).toBeVisible();
    await expect(feed.getByText("Verified", { exact: true })).toHaveCount(3);

    await page.getByRole("link", { name: "View Report Card" }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.getByRole("heading", { name: "Resume Proof Audit Report" })).toBeVisible();
    await expect(page.getByText("Strong proof signal")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "alexrivera/proof-api", exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText("README present")).toBeVisible();

    await page.getByRole("button", { name: /download report \(pdf\)/i }).click();
    const printCalls = await page.evaluate(
      () => (window as unknown as { __printCalls: number }).__printCalls,
    );
    expect(printCalls).toBe(1);

    // Rescan same resume triggers a fresh live scan and returns cleanly to report
    await page.getByRole("button", { name: /rescan same resume/i }).click();
    await expect(page).toHaveURL(/\/scan$/);
    await expect(page.getByText("Proof Score Ready")).toBeVisible();
    await page.getByRole("link", { name: "View Report Card" }).click();
    await expect(page).toHaveURL(/\/report$/);

    // Clicking Inspecta logo resets session and shows clean Hero without upload form or stale links
    await page.getByRole("navigation", { name: "Primary Navigation" }).getByRole("link", { name: "Inspecta" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /Confirm these links/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /get started/i })).toBeVisible();
  });

  test("broken-links resume displays all five deterministic verdict states", async ({ page }) => {
    const mixedPdf = buildSyntheticPdf([
      {
        lines: [
          { text: "Samira Patel - Product Engineer", x: 72, y: 740 },
          { text: "Email: samira@example.org", x: 72, y: 710 },
          { text: "Portfolio: https://samirapatel.dev", x: 72, y: 680 },
          { text: "Demo: https://old-project.vercel.app", x: 72, y: 650 },
          { text: "LinkedIn: https://www.linkedin.com/in/samirapatel", x: 72, y: 620 },
          { text: "Docs: https://docs.slowhost.example/spec", x: 72, y: 590 },
        ],
      },
    ]);

    await mockScanAndSummaryRoutes(page, {
      proofScore: 52,
      templatesByHost: {
        "samirapatel.dev": {
          verdict: "HEALTHY",
          reason: "HTTP 200 OK.",
          httpStatus: 200,
        },
        "example.org": {
          verdict: "WARNING",
          reason: "Domain MX lookup could not be confirmed; syntax valid.",
        },
        "old-project.vercel.app": {
          verdict: "DEAD",
          reason: "HTTP 404 deployment not found.",
          httpStatus: 404,
        },
        "www.linkedin.com": {
          verdict: "BOT_PROTECTED",
          reason: "HTTP 999 anti-bot challenge — kept neutral in Proof Score.",
          httpStatus: 999,
        },
        "docs.slowhost.example": {
          verdict: "UNVERIFIED",
          reason: "Request timed out before a definitive status was returned.",
        },
      },
      summaryResponse: {
        aiSummary: null,
        aiUnavailableReason: "AI summary unavailable right now — deterministic audit shown below.",
      },
    });

    await page.goto("/upload");
    await page.locator('input[type="file"]').setInputFiles({
      name: "samira-mixed.pdf",
      mimeType: "application/pdf",
      buffer: mixedPdf,
    });

    await page.getByRole("button", { name: /continue to review/i }).click();
    await page.getByRole("button", { name: /confirm 5 links/i }).click();

    await expect(page).toHaveURL(/\/scan$/);
    const feed = page.getByRole("complementary", { name: "Live Verification Feed" });
    await expect(feed.getByText("Verified", { exact: true })).toBeVisible();
    await expect(feed.getByText("Warning", { exact: true })).toBeVisible();
    await expect(feed.getByText("Dead", { exact: true })).toBeVisible();
    await expect(feed.getByText("Bot-protected", { exact: true })).toBeVisible();
    await expect(feed.getByText("Unverified", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: "View Report Card" }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(
      page.getByText("AI summary unavailable right now — deterministic audit shown below."),
    ).toBeVisible();
  });

  test("rejects oversized, unsupported, and spoofed files with friendly inline errors", async ({
    page,
  }) => {
    await page.goto("/upload");

    const fileInput = page.locator('input[type="file"]');
    const continueButton = page.getByRole("button", { name: /continue to review/i });
    const alertBox = page.locator("#upload-zone-error");

    // 1. Unsupported extension / MIME type
    await fileInput.setInputFiles({
      name: "resume-photo.png",
      mimeType: "image/png",
      buffer: Buffer.from("fake-png-bytes"),
    });
    await expect(alertBox).toContainText("Unsupported file format");
    await expect(continueButton).toBeDisabled();

    // 2. Oversized PDF (> 5 MB)
    await fileInput.setInputFiles({
      name: "huge-resume.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1024, 0x20),
    });
    await expect(alertBox).toContainText("too large");
    await expect(continueButton).toBeDisabled();

    // 3. Spoofed PDF renamed to .docx triggers real server-side magic-byte rejection
    await fileInput.setInputFiles({
      name: "spoofed-resume.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
    });
    await expect(continueButton).toBeEnabled();
    await continueButton.click();

    await expect(alertBox).toContainText("PDF renamed to .docx");
    await expect(page).toHaveURL(/\/upload$/);
  });

  test("preserves theme toggle across reload and fits 360px mobile viewport without overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const htmlElement = page.locator("html");
    await expect(htmlElement).toHaveClass(/dark/);

    await page.getByRole("button", { name: "Toggle dark and light theme" }).click();
    await expect(htmlElement).not.toHaveClass(/dark/);

    await page.reload();
    await expect(htmlElement).not.toHaveClass(/dark/);
  });

  test("navbar and public pages remain responsive across 320px, 375px, 768px, and 1280px viewports", async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 720 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ];
    const routes = ["/", "/upload", "/how-it-works", "/privacy"];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of routes) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `Horizontal overflow on ${route} at ${vp.width}px`).toBe(false);

        const nav = page.getByRole("navigation", { name: "Primary Navigation" });
        const navBox = await nav.boundingBox();
        expect(navBox).not.toBeNull();
        if (navBox) {
          expect(navBox.width).toBeLessThanOrEqual(vp.width);
        }

        if (route !== "/upload") {
          const uploadBtn = nav.getByRole("link", { name: "Upload Resume" });
          const btnBox = await uploadBtn.boundingBox();
          expect(btnBox).not.toBeNull();
          if (btnBox) {
            expect(btnBox.x + btnBox.width).toBeLessThanOrEqual(vp.width);
            expect(btnBox.height).toBeLessThanOrEqual(52);
          }
        }
      }
    }
  });

  test("homepage hero Get Started routes to dedicated upload page", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText(/Drop your resume here, or click to browse/i)).toHaveCount(0);
    await expect(page.getByText(/NO DATABASE/i).first()).toBeVisible();
    await page.getByRole("link", { name: /get started/i }).click();
    await expect(page).toHaveURL(/\/upload$/);
    await expect(page.getByText(/Drop your resume here, or click to browse/i)).toBeVisible();
  });

  test("warns on non-resume PDFs and blocks scan when zero links exist", async ({ page }) => {
    const emptyInvoicePdf = buildSyntheticPdf([
      {
        lines: [
          { text: "Invoice #9041 - Office Furniture Supply", x: 72, y: 740 },
          { text: "Subtotal: $420.00 - Paid in full on 2026-11-01.", x: 72, y: 710 },
        ],
      },
    ]);

    const nonResumeWithLinkPdf = buildSyntheticPdf([
      {
        lines: [
          { text: "Municipal Transit Timetable - Route 14 Schedule", x: 72, y: 740 },
          { text: "Reference: https://example.org/timetable-update", x: 72, y: 710 },
        ],
      },
    ]);

    await page.goto("/upload");
    const fileInput = page.locator('input[type="file"]');

    await fileInput.setInputFiles({
      name: "invoice.pdf",
      mimeType: "application/pdf",
      buffer: emptyInvoicePdf,
    });
    await page.getByRole("button", { name: /continue to review/i }).click();
    await expect(page.getByText("No links found in invoice.pdf")).toBeVisible();
    await expect(page.getByText(/does not appear to be a resume/i)).toBeVisible();

    await page.getByRole("button", { name: /try another resume/i }).click();

    await fileInput.setInputFiles({
      name: "schedule.pdf",
      mimeType: "application/pdf",
      buffer: nonResumeWithLinkPdf,
    });
    await page.getByRole("button", { name: /continue to review/i }).click();
    await expect(page.getByRole("heading", { name: "Confirm these links" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("doesn't look like a resume");
  });

  test("live unmocked /api/scan and /api/summary complete cleanly to report", async ({ page }) => {
    const emailOnlyResumePdf = buildSyntheticPdf([
      {
        lines: [
          { text: "Jordan Kim - Software Engineer Resume", x: 72, y: 740 },
          { text: "Experience: Built TypeScript web services.", x: 72, y: 710 },
          { text: "Contact: jordan.kim@example.com", x: 72, y: 680 },
        ],
      },
    ]);

    await page.goto("/upload");
    await page.locator('input[type="file"]').setInputFiles({
      name: "jordan-resume.pdf",
      mimeType: "application/pdf",
      buffer: emailOnlyResumePdf,
    });

    await page.getByRole("button", { name: /continue to review/i }).click();
    await page.getByRole("button", { name: /confirm 1 link/i }).click();

    await expect(page).toHaveURL(/\/scan$/);
    await expect(page.getByText("Proof Score Ready")).toBeVisible();
    await expect(page.getByRole("link", { name: "View Report Card" })).toBeVisible();

    await page.getByRole("link", { name: "View Report Card" }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.getByRole("heading", { name: "Resume Proof Audit Report" })).toBeVisible();
    await expect(page.getByRole("table").getByText("jordan.kim@example.com")).toBeVisible();
  });
});
