import { describe, expect, it } from "vitest";
import { calculateProofScore, computeSummaryCounts, isRepoStale } from "@/lib/score";
import type { CheckResult, ClaimMatch } from "@/lib/types";

function makeCheck(overrides: Partial<CheckResult>): CheckResult {
  return {
    id: "1",
    url: "https://example.com",
    host: "example.com",
    linkType: "LIVE_DEMO",
    verdict: "HEALTHY",
    reason: "Page loads cleanly",
    latencyMs: 50,
    ...overrides,
  };
}

describe("calculateProofScore", () => {
  const fixedNow = new Date("2026-12-06T00:00:00Z");

  it("returns 0 for empty checks and 100 when all checks are healthy", () => {
    expect(calculateProofScore({ checks: [], now: fixedNow }).score).toBe(0);
    expect(
      calculateProofScore({
        checks: [
          makeCheck({ id: "1", linkType: "LIVE_DEMO", verdict: "HEALTHY" }),
          makeCheck({ id: "2", linkType: "EMAIL", verdict: "HEALTHY" }),
        ],
        now: fixedNow,
      }).score,
    ).toBe(100);
  });

  it("keeps BOT_PROTECTED and UNVERIFIED checks strictly neutral", () => {
    const result = calculateProofScore({
      checks: [
        makeCheck({ id: "1", verdict: "HEALTHY" }),
        makeCheck({ id: "2", linkType: "LINKEDIN", verdict: "BOT_PROTECTED" }),
        makeCheck({ id: "3", linkType: "PORTFOLIO", verdict: "BOT_PROTECTED" }),
        makeCheck({ id: "4", linkType: "GITHUB_REPO", verdict: "UNVERIFIED" }),
        makeCheck({ id: "5", linkType: "DOCS", verdict: "UNVERIFIED" }),
      ],
      now: fixedNow,
    });

    expect(result.score).toBe(100);
    expect(result.neutralCount).toBe(4);
  });

  it("weights dead demo links heaviest, claim mismatches medium, and stale/no-README medium-low", () => {
    const deadDemo = calculateProofScore({
      checks: [makeCheck({ linkType: "LIVE_DEMO", verdict: "DEAD" })],
      now: fixedNow,
    });
    expect(deadDemo.score).toBe(75);
    expect(deadDemo.deadPenalty).toBe(25);

    const claimMismatch: ClaimMatch = {
      repoUrl: "https://github.com/alice/app",
      status: "MISMATCH",
      claimedTech: ["React", "Socket.io"],
      repoLanguages: { HTML: 92, CSS: 8 },
      message: "Mismatch",
    };
    const claimMatch: ClaimMatch = {
      repoUrl: "https://github.com/alice/api",
      status: "MATCH",
      claimedTech: ["Go"],
      repoLanguages: { Go: 100 },
      message: "Match",
    };
    const mismatchScore = calculateProofScore({
      checks: [makeCheck({ linkType: "GITHUB_REPO", verdict: "HEALTHY" })],
      claimMatches: [claimMismatch, claimMatch],
      now: fixedNow,
    });
    expect(mismatchScore.score).toBe(88);
    expect(mismatchScore.claimMismatchPenalty).toBe(12);

    const noReadmeScore = calculateProofScore({
      checks: [
        makeCheck({
          linkType: "GITHUB_REPO",
          verdict: "WARNING",
          repoMeta: {
            fullName: "alice/app",
            archived: false,
            hasReadme: false,
            pushedAt: "2026-11-01T00:00:00Z",
            primaryLanguage: "TypeScript",
            languages: { TypeScript: 100 },
            sizeKb: 100,
          },
        }),
      ],
      now: fixedNow,
    });
    // Missing README should be penalized once (-6), not double-penalized.
    expect(noReadmeScore.missingReadmePenalty).toBe(6);
    expect(noReadmeScore.warningPenalty).toBe(0);
    expect(noReadmeScore.score).toBe(94);

    const staleRepoScore = calculateProofScore({
      checks: [
        makeCheck({
          linkType: "GITHUB_REPO",
          verdict: "HEALTHY",
          repoMeta: {
            fullName: "alice/old",
            archived: false,
            hasReadme: true,
            pushedAt: "2026-01-01T00:00:00Z",
            primaryLanguage: "Python",
            languages: { Python: 100 },
            sizeKb: 100,
          },
        }),
      ],
      now: fixedNow,
    });
    expect(isRepoStale("2026-01-01T00:00:00Z", fixedNow)).toBe(true);
    expect(isRepoStale("2026-10-01T00:00:00Z", fixedNow)).toBe(false);
    expect(staleRepoScore.staleRepoPenalty).toBe(6);
    expect(staleRepoScore.score).toBe(94);

    expect(deadDemo.deadPenalty).toBeGreaterThan(mismatchScore.claimMismatchPenalty);
    expect(mismatchScore.claimMismatchPenalty).toBeGreaterThan(staleRepoScore.staleRepoPenalty);
  });

  it("clamps score at 0 and computes accurate summary counts", () => {
    const checks = [
      makeCheck({ id: "1", linkType: "LIVE_DEMO", verdict: "DEAD" }),
      makeCheck({ id: "2", linkType: "LIVE_DEMO", verdict: "DEAD" }),
      makeCheck({ id: "3", linkType: "LIVE_DEMO", verdict: "DEAD" }),
      makeCheck({ id: "4", linkType: "LIVE_DEMO", verdict: "DEAD" }),
      makeCheck({ id: "5", linkType: "EMAIL", verdict: "WARNING" }),
      makeCheck({ id: "6", linkType: "LINKEDIN", verdict: "BOT_PROTECTED" }),
      makeCheck({ id: "7", linkType: "PORTFOLIO", verdict: "UNVERIFIED" }),
      makeCheck({ id: "8", linkType: "DOCS", verdict: "HEALTHY" }),
    ];

    expect(calculateProofScore({ checks, now: fixedNow }).score).toBe(0);
    expect(computeSummaryCounts(checks)).toEqual({
      total: 8,
      healthy: 1,
      warning: 1,
      dead: 4,
      botProtected: 1,
      unverified: 1,
    });
  });
});
