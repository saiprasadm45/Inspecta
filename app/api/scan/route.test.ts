import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/scan/route";
import { resetRateLimitForTests } from "@/lib/rateLimit";
import { ScanStreamEventSchema } from "@/lib/scanContract";
import { createScanNdjsonStream } from "@/lib/scanRunner";

async function readNdjsonEvents(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    raw += decoder.decode(value, { stream: true });
  }
  return raw
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => ScanStreamEventSchema.parse(JSON.parse(line)));
}

describe("scan streaming pipeline", () => {
  beforeEach(() => {
    resetRateLimitForTests();
  });

  it("streams per-link check events followed by final done ScanResult", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      return new Response("<html><body><h1>Demo App</h1></body></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    });

    const stream = createScanNdjsonStream(
      {
        fileName: "alice.pdf",
        fileType: "pdf",
        extractedText: "Contact alice@gmail.com and https://demo.vercel.app",
        links: [
          {
            id: "l1",
            url: "mailto:alice@gmail.com",
            rawUrl: "alice@gmail.com",
            host: "gmail.com",
            linkType: "EMAIL",
            extractedFrom: "regex",
            needsConfirmation: true,
          },
          {
            id: "l2",
            url: "https://demo.vercel.app",
            rawUrl: "https://demo.vercel.app",
            host: "demo.vercel.app",
            linkType: "LIVE_DEMO",
            extractedFrom: "annotation",
            needsConfirmation: false,
          },
        ],
      },
      {
        verifierDeps: {
          fetchFn,
          dnsLookupFn: async () => [{ address: "93.184.216.34", family: 4 }],
        },
      },
    );

    const events = await readNdjsonEvents(stream);
    const checkEvents = events.filter((e) => e.type === "check");
    const doneEvents = events.filter((e) => e.type === "done");

    expect(checkEvents).toHaveLength(2);
    expect(doneEvents).toHaveLength(1);
    expect(doneEvents[0].scanResult.fileName).toBe("alice.pdf");
    expect(doneEvents[0].scanResult.proofScore).toBe(100);
    expect(doneEvents[0].scanResult.checks).toHaveLength(2);
  });

  it("computes claim-vs-repo mismatches and applies Proof Score penalty in final ScanResult", async () => {
    const fetchFn = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === "https://api.github.com/repos/alice/chat-app") {
        return Response.json({
          full_name: "alice/chat-app",
          archived: false,
          pushed_at: new Date().toISOString(),
          language: "HTML",
          size: 50,
        });
      }
      if (url === "https://api.github.com/repos/alice/chat-app/languages") {
        return Response.json({ HTML: 9200, CSS: 800 });
      }
      return Response.json({ name: "README.md" });
    });

    const stream = createScanNdjsonStream(
      {
        fileName: "alice.pdf",
        fileType: "pdf",
        links: [
          {
            id: "gh1",
            url: "https://github.com/alice/chat-app",
            rawUrl: "https://github.com/alice/chat-app",
            host: "github.com",
            linkType: "GITHUB_REPO",
            extractedFrom: "annotation",
            needsConfirmation: false,
            contextText: "Built real-time chat with React + Socket.io",
          },
        ],
      },
      {
        verifierDeps: {
          fetchFn,
          githubToken: "",
          dnsLookupFn: async () => [{ address: "93.184.216.34", family: 4 }],
        },
      },
    );

    const events = await readNdjsonEvents(stream);
    const done = events.find((e) => e.type === "done");
    expect(done?.scanResult.claimMatches).toHaveLength(1);
    expect(done?.scanResult.claimMatches[0]?.status).toBe("MISMATCH");
    expect(done?.scanResult.proofScore).toBe(88);
  });

  it("validates payloads and enforces per-IP rate limiting on POST /api/scan", async () => {
    const badRes = await POST(
      new Request("http://localhost/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.5" },
        body: JSON.stringify({ fileName: "cv.pdf", fileType: "pdf", links: [] }),
      }),
    );
    expect(badRes.status).toBe(400);

    // Exhaust remaining 4 requests in window for this IP (badRes consumed slot 1).
    for (let i = 0; i < 4; i++) {
      await POST(
        new Request("http://localhost/api/scan", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.5" },
          body: "invalid-json",
        }),
      );
    }

    const limitedRes = await POST(
      new Request("http://localhost/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.5" },
        body: JSON.stringify({ fileName: "cv.pdf", fileType: "pdf", links: [] }),
      }),
    );
    expect(limitedRes.status).toBe(429);
  });
});
