import { describe, expect, it } from "vitest";
import { evaluateRepoClaim, extractClaimedTechSpecs, matchRepoClaims } from "@/lib/claimMatcher";
import type { CheckResult } from "@/lib/types";

function makeGitHubCheck(overrides: Partial<CheckResult>): CheckResult {
  return {
    id: "gh-1",
    url: "https://github.com/alice/project",
    host: "github.com",
    linkType: "GITHUB_REPO",
    verdict: "HEALTHY",
    reason: "Public GitHub repository verified",
    latencyMs: 80,
    contextText: "",
    repoMeta: {
      fullName: "alice/project",
      archived: false,
      hasReadme: true,
      pushedAt: "2026-11-15T00:00:00Z",
      primaryLanguage: "TypeScript",
      languages: { TypeScript: 90, CSS: 10 },
      sizeKb: 300,
    },
    ...overrides,
  };
}

describe("claimMatcher", () => {
  const fixedNow = new Date("2026-12-06T00:00:00Z");

  it("detects React + Socket.io vs 92% HTML/CSS signal mismatch without accusatory wording", () => {
    const check = makeGitHubCheck({
      contextText: "Built real-time chat app using React + Socket.io.",
      repoMeta: {
        fullName: "alice/chat-demo",
        archived: false,
        hasReadme: true,
        pushedAt: "2026-11-15T00:00:00Z",
        primaryLanguage: "HTML",
        languages: { HTML: 92, CSS: 8 },
        sizeKb: 45,
      },
    });

    const match = evaluateRepoClaim(check, fixedNow);
    expect(match).not.toBeNull();
    expect(match?.status).toBe("MISMATCH");
    expect(match?.claimedTech).toEqual(["React", "Socket.io"]);
    expect(match?.message).toContain("HTML 92%");
    expect(match?.message).toContain("React + Socket.io");
    expect(match?.message.toLowerCase()).not.toContain("lying");
  });

  it("renders matching tech claims positively and ignores infra-only keywords", () => {
    const check = makeGitHubCheck({
      contextText: "Built distributed task queue in Go with Redis and Docker.",
      repoMeta: {
        fullName: "alice/go-queue",
        archived: false,
        hasReadme: true,
        pushedAt: "2026-11-20T00:00:00Z",
        primaryLanguage: "Go",
        languages: { Go: 96, Shell: 4 },
        sizeKb: 500,
      },
    });

    const match = evaluateRepoClaim(check, fixedNow);
    expect(match).not.toBeNull();
    expect(match?.status).toBe("MATCH");
    expect(match?.claimedTech).toEqual(["Go"]);
    expect(match?.message).toContain("Claim backed by repo");
  });

  it("flags active-development claims on stale/archived repos and missing READMEs", () => {
    const staleActive = makeGitHubCheck({
      contextText: "Actively building an analytics pipeline in Python.",
      repoMeta: {
        fullName: "alice/analytics",
        archived: false,
        hasReadme: true,
        pushedAt: "2026-01-01T00:00:00Z",
        primaryLanguage: "Python",
        languages: { Python: 100 },
        sizeKb: 220,
      },
    });
    const staleRes = evaluateRepoClaim(staleActive, fixedNow);
    expect(staleRes?.status).toBe("MISMATCH");
    expect(staleRes?.message).toContain("6 months");

    const noReadme = makeGitHubCheck({
      contextText: "Full-stack Next.js portfolio dashboard.",
      repoMeta: {
        fullName: "alice/dashboard",
        archived: false,
        hasReadme: false,
        pushedAt: "2026-11-25T00:00:00Z",
        primaryLanguage: "TypeScript",
        languages: { TypeScript: 100 },
        sizeKb: 180,
      },
    });
    const readmeRes = evaluateRepoClaim(noReadme, fixedNow);
    expect(readmeRes?.status).toBe("MISMATCH");
    expect(readmeRes?.message).toContain("README");
  });

  it("skips non-GitHub checks or repos with no extractable tech/status claims", () => {
    const noClaims = makeGitHubCheck({ contextText: "Personal side project." });
    const nonGitHub = makeGitHubCheck({ linkType: "LIVE_DEMO", contextText: "Built in React" });

    expect(extractClaimedTechSpecs("C++ and C# backend")).toHaveLength(2);
    expect(matchRepoClaims([noClaims, nonGitHub], fixedNow)).toEqual([]);
  });
});
