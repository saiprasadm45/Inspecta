import { describe, expect, it, vi } from "vitest";
import { VERDICT_REASONS } from "@/lib/constants";
import { extractVisibleHtmlText, inspectHtmlContent } from "@/lib/htmlInspector";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { verifyUrl, type DnsLookupFn } from "@/lib/verifier";

const safeDnsLookup: DnsLookupFn = async () => [{ address: "93.184.216.34", family: 4 }];

function makeDemoLink(url: string): ExtractedLink {
  return {
    id: `link-${url}`,
    url,
    rawUrl: url,
    host: new URL(url).hostname,
    linkType: "LIVE_DEMO",
    extractedFrom: "annotation",
    needsConfirmation: false,
  };
}

describe("inspectHtmlContent", () => {
  it("flags Next.js / framework failure markers on 200 HTML as WARNING", () => {
    const samples = [
      "<html><body><h2>Application error: a client-side exception has occurred</h2></body></html>",
      "<html><head><title>500: Internal Server Error</title></head><body><h1>Internal Server Error</h1></body></html>",
      "<html><body><div>404: This page could not be found.</div></body></html>",
      "<html><body><pre>Error: Unexpected token in JSON</pre></body></html>",
    ];

    for (const html of samples) {
      const decision = inspectHtmlContent(html, "LIVE_DEMO");
      expect(decision).toEqual({
        verdict: "WARNING",
        reason: VERDICT_REASONS.BROKEN_200,
      });
    }
  });

  it("flags sleeping or spending-paused free-tier hosts as WARNING", () => {
    const pausedHtml =
      "<html><head><title>Deployment Paused</title></head><body><h1>This deployment is temporarily paused</h1></body></html>";
    expect(inspectHtmlContent(pausedHtml, "LIVE_DEMO")).toEqual({
      verdict: "WARNING",
      reason: VERDICT_REASONS.PAUSED_APP,
    });

    const sleepingHtml = "<html><body><p>This app is currently sleeping.</p></body></html>";
    expect(inspectHtmlContent(sleepingHtml, "PORTFOLIO")).toEqual({
      verdict: "WARNING",
      reason: VERDICT_REASONS.PAUSED_APP,
    });
  });

  it("flags empty #__next / #root shells and completely blank bodies as WARNING", () => {
    const emptyNext =
      '<html><head><title>App</title></head><body><div id="__next"></div><script src="/app.js"></script></body></html>';
    expect(inspectHtmlContent(emptyNext, "LIVE_DEMO")).toEqual({
      verdict: "WARNING",
      reason: VERDICT_REASONS.EMPTY_SHELL,
    });

    const emptyRootWithNoscript =
      '<html><body><div id="root"></div><noscript>You need to enable JavaScript to run this app.</noscript></body></html>';
    expect(inspectHtmlContent(emptyRootWithNoscript, "LIVE_DEMO")).toEqual({
      verdict: "WARNING",
      reason: VERDICT_REASONS.EMPTY_SHELL,
    });

    const blankBody = "<html><head><title>Blank</title></head><body>   </body></html>";
    expect(inspectHtmlContent(blankBody, "LIVE_DEMO")).toEqual({
      verdict: "WARNING",
      reason: VERDICT_REASONS.EMPTY_SHELL,
    });
  });

  it("detects login-gated apps with password forms as WARNING", () => {
    const loginHtml = `
      <html>
        <head><title>Sign in</title></head>
        <body>
          <main>
            <h1>Log in to continue</h1>
            <form><input type="email" name="email"/><input type="password" name="password"/><button>Sign in</button></form>
          </main>
        </body>
      </html>
    `;
    expect(inspectHtmlContent(loginHtml, "LIVE_DEMO")).toEqual({
      verdict: "WARNING",
      reason: VERDICT_REASONS.LOGIN_WALL,
    });
  });

  it("does not falsely warn on healthy apps, script-only strings, or docs/repo links", () => {
    const healthyNext = `
      <html>
        <body>
          <div id="__next">
            <main>
              <h1>TaskFlow — Realtime Kanban</h1>
              <p>Manage team sprints, track tasks, and collaborate live across workspaces.</p>
            </main>
          </div>
          <script>window.__ERR_MSG__ = "Application error: Internal Server Error";</script>
        </body>
      </html>
    `;
    expect(extractVisibleHtmlText(healthyNext)).not.toContain("Application error");
    expect(inspectHtmlContent(healthyNext, "LIVE_DEMO")).toBeNull();

    const docsArticle =
      "<html><body><h1>Handling Internal Server Error in Express</h1></body></html>";
    expect(inspectHtmlContent(docsArticle, "DOCS")).toBeNull();
    expect(inspectHtmlContent(docsArticle, "GITHUB_REPO")).toBeNull();
  });

  it("integrates with verifyUrl to turn 200-but-broken LIVE_DEMO responses into WARNING", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      return new Response(
        "<html><body><h1>Application error: a client-side exception has occurred</h1></body></html>",
        { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
      );
    });

    const result = await verifyUrl(makeDemoLink("https://broken-demo.vercel.app"), {
      fetchFn,
      dnsLookupFn: safeDnsLookup,
    });

    expect(result.httpStatus).toBe(200);
    expect(result.verdict).toBe("WARNING");
    expect(result.reason).toBe(VERDICT_REASONS.BROKEN_200);
    expect(result.htmlSnippet).toContain("Application error");
  });
});
