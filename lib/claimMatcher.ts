import {
  ACTIVE_STATUS_CLAIM_RE,
  MIN_EXPECTED_LANGUAGE_SHARE_PCT,
  TECH_SIGNAL_SPECS,
  type TechSignalSpec,
} from "@/lib/claimConstants";
import { formatLanguageSummary } from "@/lib/reportHelpers";
import { isRepoStale } from "@/lib/score";
import type { CheckResult, ClaimMatch } from "@/lib/types";

export function extractClaimedTechSpecs(text: string): TechSignalSpec[] {
  if (!text.trim()) {
    return [];
  }
  return TECH_SIGNAL_SPECS.filter((spec) => spec.pattern.test(text));
}

function getExpectedLanguageShare(
  languages: Record<string, number>,
  expectedLanguages: readonly string[],
): number {
  let share = 0;
  for (const [lang, pct] of Object.entries(languages)) {
    if (expectedLanguages.some((exp) => exp.toLowerCase() === lang.toLowerCase())) {
      share += pct;
    }
  }
  return share;
}

export function evaluateRepoClaim(
  check: CheckResult,
  now: Date = new Date(),
): ClaimMatch | null {
  if (check.linkType !== "GITHUB_REPO" || !check.repoMeta) {
    return null;
  }

  const context = check.contextText?.trim() ?? "";
  if (!context) {
    return null;
  }

  const meta = check.repoMeta;
  const specs = extractClaimedTechSpecs(context);
  const claimsActive = ACTIVE_STATUS_CLAIM_RE.test(context);

  if (specs.length === 0 && !claimsActive) {
    return null;
  }

  const claimedTech = specs.map((s) => s.label);
  const hasLanguages = Object.keys(meta.languages).length > 0;
  const topLanguagesText = formatLanguageSummary(meta.languages);

  const unmatchedSpecs = hasLanguages
    ? specs.filter(
        (spec) =>
          getExpectedLanguageShare(meta.languages, spec.expectedLanguages) <
          MIN_EXPECTED_LANGUAGE_SHARE_PCT,
      )
    : [];

  const mismatchReasons: string[] = [];

  if (hasLanguages && unmatchedSpecs.length > 0 && unmatchedSpecs.length === specs.length) {
    mismatchReasons.push(
      `Repo shows ${topLanguagesText} while your resume claims ${claimedTech.join(" + ")}. Either this is the wrong repo, or the claim needs softening.`,
    );
  } else if (hasLanguages && unmatchedSpecs.length > 0) {
    const missingNames = unmatchedSpecs.map((s) => s.label).join(" + ");
    mismatchReasons.push(
      `Repo shows ${topLanguagesText}, with little or no code matching ${missingNames}. Consider verifying the repository link or clarifying your role.`,
    );
  }

  if (claimsActive && (meta.archived || isRepoStale(meta.pushedAt, now))) {
    mismatchReasons.push(
      meta.archived
        ? "Resume describes this project as actively developed, but the repository is archived."
        : "Resume describes this project as actively developed, but the last commit is over 6 months old.",
    );
  }

  if (!meta.hasReadme && specs.length > 0) {
    mismatchReasons.push("Repository is missing a README to document these claimed features.");
  }

  if (mismatchReasons.length > 0) {
    return {
      repoUrl: check.url,
      status: "MISMATCH",
      claimedTech,
      repoLanguages: meta.languages,
      message: mismatchReasons.join(" "),
    };
  }

  const summary =
    claimedTech.length > 0
      ? `Claim backed by repo — ${topLanguagesText} aligns with ${claimedTech.join(", ")}.`
      : "Claim backed by repo — recent commit activity matches active project status.";

  return {
    repoUrl: check.url,
    status: "MATCH",
    claimedTech,
    repoLanguages: meta.languages,
    message: summary,
  };
}

export function matchRepoClaims(
  checks: CheckResult[],
  now: Date = new Date(),
): ClaimMatch[] {
  const matches: ClaimMatch[] = [];
  for (const check of checks) {
    const evaluated = evaluateRepoClaim(check, now);
    if (evaluated) {
      matches.push(evaluated);
    }
  }
  return matches;
}
