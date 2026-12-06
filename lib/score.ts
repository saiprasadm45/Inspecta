import { PROOF_SCORE_WEIGHTS, REPO_STALE_DAYS } from "@/lib/constants";
import type { CheckResult, ClaimMatch, ScanSummaryCounts } from "@/lib/types";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type ProofScoreBreakdown = {
  score: number;
  deadPenalty: number;
  warningPenalty: number;
  staleRepoPenalty: number;
  missingReadmePenalty: number;
  claimMismatchPenalty: number;
  neutralCount: number;
};

export function isRepoStale(pushedAt: string | null | undefined, now = new Date()): boolean {
  if (!pushedAt) {
    return false;
  }
  const pushedMs = Date.parse(pushedAt);
  if (Number.isNaN(pushedMs)) {
    return false;
  }
  const ageDays = (now.getTime() - pushedMs) / MS_PER_DAY;
  return ageDays > REPO_STALE_DAYS;
}

export function computeSummaryCounts(checks: CheckResult[]): ScanSummaryCounts {
  const counts: ScanSummaryCounts = {
    total: checks.length,
    healthy: 0,
    warning: 0,
    dead: 0,
    botProtected: 0,
    unverified: 0,
  };

  for (const check of checks) {
    switch (check.verdict) {
      case "HEALTHY":
        counts.healthy += 1;
        break;
      case "WARNING":
        counts.warning += 1;
        break;
      case "DEAD":
        counts.dead += 1;
        break;
      case "BOT_PROTECTED":
        counts.botProtected += 1;
        break;
      case "UNVERIFIED":
        counts.unverified += 1;
        break;
    }
  }

  return counts;
}

/**
 * Deterministic Proof Score (0-100) per PRD FR-27:
 * - Confirmed-dead demo links carry the heaviest penalty
 * - Claim-vs-repo mismatches carry medium penalty
 * - Stale repos (>6 months) and missing READMEs carry medium-low penalty
 * - BOT_PROTECTED and UNVERIFIED verdicts are strictly NEUTRAL (0 penalty)
 */
export function calculateProofScore(input: {
  checks: CheckResult[];
  claimMatches?: ClaimMatch[];
  now?: Date;
}): ProofScoreBreakdown {
  const { checks, claimMatches = [], now = new Date() } = input;

  if (checks.length === 0) {
    return {
      score: 0,
      deadPenalty: 0,
      warningPenalty: 0,
      staleRepoPenalty: 0,
      missingReadmePenalty: 0,
      claimMismatchPenalty: 0,
      neutralCount: 0,
    };
  }

  let deadPenalty = 0;
  let warningPenalty = 0;
  let staleRepoPenalty = 0;
  let missingReadmePenalty = 0;
  let neutralCount = 0;

  for (const check of checks) {
    if (check.verdict === "BOT_PROTECTED" || check.verdict === "UNVERIFIED") {
      neutralCount += 1;
      continue;
    }

    if (check.verdict === "DEAD") {
      if (check.linkType === "LIVE_DEMO") {
        deadPenalty += PROOF_SCORE_WEIGHTS.DEAD_DEMO;
      } else if (check.linkType === "GITHUB_REPO") {
        deadPenalty += PROOF_SCORE_WEIGHTS.DEAD_GITHUB;
      } else {
        deadPenalty += PROOF_SCORE_WEIGHTS.DEAD_OTHER;
      }
      continue;
    }

    if (check.verdict === "WARNING") {
      if (check.linkType === "EMAIL") {
        warningPenalty += PROOF_SCORE_WEIGHTS.WARNING_EMAIL;
      } else if (
        check.linkType === "LIVE_DEMO" ||
        check.linkType === "PORTFOLIO" ||
        check.linkType === "UNKNOWN"
      ) {
        warningPenalty += PROOF_SCORE_WEIGHTS.WARNING_DEMO_OR_SITE;
      } else if (check.linkType === "GITHUB_REPO") {
        const meta = check.repoMeta;
        if (meta?.archived || meta?.sizeKb === 0) {
          warningPenalty += PROOF_SCORE_WEIGHTS.WARNING_REPO_ARCHIVED_OR_EMPTY;
        } else if (meta?.renamedTo) {
          warningPenalty += PROOF_SCORE_WEIGHTS.WARNING_REPO_RENAMED;
        } else if (meta && !meta.hasReadme) {
          // Accounted in missingReadmePenalty below to avoid double-penalizing.
        } else {
          warningPenalty += PROOF_SCORE_WEIGHTS.WARNING_OTHER;
        }
      } else {
        warningPenalty += PROOF_SCORE_WEIGHTS.WARNING_OTHER;
      }
    }

    if (check.linkType === "GITHUB_REPO" && check.repoMeta) {
      if (!check.repoMeta.hasReadme) {
        missingReadmePenalty += PROOF_SCORE_WEIGHTS.MISSING_README;
      }
      if (isRepoStale(check.repoMeta.pushedAt, now)) {
        staleRepoPenalty += PROOF_SCORE_WEIGHTS.STALE_REPO;
      }
    }
  }

  let claimMismatchPenalty = 0;
  for (const match of claimMatches) {
    if (match.status === "MISMATCH") {
      claimMismatchPenalty += PROOF_SCORE_WEIGHTS.CLAIM_MISMATCH;
    }
  }

  const totalPenalty =
    deadPenalty +
    warningPenalty +
    staleRepoPenalty +
    missingReadmePenalty +
    claimMismatchPenalty;

  const score = Math.max(0, Math.min(100, Math.round(100 - totalPenalty)));

  return {
    score,
    deadPenalty,
    warningPenalty,
    staleRepoPenalty,
    missingReadmePenalty,
    claimMismatchPenalty,
    neutralCount,
  };
}
