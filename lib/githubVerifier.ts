import { z } from "zod";
import {
  FETCH_TIMEOUT_MS,
  GITHUB_API_BASE,
  GITHUB_API_VERSION,
  GITHUB_USER_AGENT,
  VERDICT_REASONS,
} from "@/lib/constants";
import { getServerEnv } from "@/lib/env";
import type { ExtractedLink } from "@/lib/linkClassifier";
import type { CheckResult, GitHubRepoMeta } from "@/lib/types";

const GitHubRepoApiSchema = z.object({
  full_name: z.string().min(1),
  archived: z.boolean(),
  pushed_at: z.string().nullable(),
  language: z.string().nullable(),
  size: z.number().nonnegative(),
});

const GitHubLanguagesApiSchema = z.record(z.string(), z.number().nonnegative());

export type ParsedGitHubTarget = {
  owner: string;
  repo: string;
  blobRef?: string;
  blobPath?: string;
};

export type GitHubVerifierDeps = {
  fetchFn?: typeof fetch;
  githubToken?: string;
  timeoutMs?: number;
  nowFn?: () => number;
};

export function parseGitHubRepoUrl(rawUrl: string): ParsedGitHubTarget | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    return null;
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length < 2) {
    return null;
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");
  if (!owner || !repo) {
    return null;
  }

  if ((segments[2] === "blob" || segments[2] === "tree") && segments.length >= 5) {
    return {
      owner,
      repo,
      blobRef: segments[3],
      blobPath: segments.slice(4).join("/"),
    };
  }

  return { owner, repo };
}

function buildGitHubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
    "User-Agent": GITHUB_USER_AGENT,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function toLanguagePercentages(raw: Record<string, number>): Record<string, number> {
  const total = Object.values(raw).reduce((sum, bytes) => sum + bytes, 0);
  if (total <= 0) {
    return {};
  }
  const percentages: Record<string, number> = {};
  for (const [lang, bytes] of Object.entries(raw)) {
    percentages[lang] = Math.round((bytes / total) * 1000) / 10;
  }
  return percentages;
}

async function fetchGitHubApi(
  apiUrl: string,
  fetchFn: typeof fetch,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<Response> {
  const response = await fetchFn(apiUrl, {
    method: "GET",
    redirect: "follow",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });

  // Follow an explicit 301/302 Location when mocked transports omit auto-redirect.
  if (response.status === 301 || response.status === 302) {
    const location = response.headers.get("location");
    if (location && location.startsWith(`${GITHUB_API_BASE}/`)) {
      return fetchFn(location, {
        method: "GET",
        redirect: "follow",
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
    }
  }

  return response;
}

function buildGitHubCheckResult(
  link: ExtractedLink,
  latencyMs: number,
  verdict: CheckResult["verdict"],
  reason: string,
  extra?: Partial<CheckResult>,
): CheckResult {
  return {
    id: link.id,
    url: link.url,
    rawUrl: link.rawUrl,
    host: link.host,
    linkType: link.linkType,
    verdict,
    reason,
    latencyMs: Math.max(0, Math.round(latencyMs)),
    extractedFrom: link.extractedFrom,
    needsConfirmation: link.needsConfirmation,
    anchorText: link.anchorText,
    contextText: link.contextText,
    ...extra,
  };
}

export async function verifyGitHubRepo(
  link: ExtractedLink,
  deps: GitHubVerifierDeps = {},
): Promise<CheckResult> {
  const now = deps.nowFn ?? (() => Date.now());
  const startedAt = now();
  const parsedTarget = parseGitHubRepoUrl(link.url);
  if (!parsedTarget) {
    return buildGitHubCheckResult(link, 0, "UNVERIFIED", VERDICT_REASONS.INVALID_URL);
  }

  const fetchFn = deps.fetchFn ?? fetch;
  const timeoutMs = deps.timeoutMs ?? FETCH_TIMEOUT_MS;
  const token = deps.githubToken ?? getServerEnv().GITHUB_TOKEN;
  const headers = buildGitHubHeaders(token);
  const { owner, repo, blobRef, blobPath } = parsedTarget;
  const repoApiUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  try {
    const repoRes = await fetchGitHubApi(repoApiUrl, fetchFn, headers, timeoutMs);

    if (repoRes.status === 404) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "UNVERIFIED",
        VERDICT_REASONS.GITHUB_PRIVATE_OR_DELETED,
        { httpStatus: 404 },
      );
    }

    if (repoRes.status === 403 || repoRes.status === 429) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "UNVERIFIED",
        VERDICT_REASONS.GITHUB_RATE_LIMITED,
        { httpStatus: repoRes.status },
      );
    }

    if (!repoRes.ok) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "UNVERIFIED",
        VERDICT_REASONS.GITHUB_API_ERROR,
        { httpStatus: repoRes.status <= 999 ? repoRes.status : undefined },
      );
    }

    const repoParsed = GitHubRepoApiSchema.safeParse(await repoRes.json());
    if (!repoParsed.success) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "UNVERIFIED",
        VERDICT_REASONS.GITHUB_API_ERROR,
      );
    }

    const repoData = repoParsed.data;
    if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repoData.full_name)) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "UNVERIFIED",
        VERDICT_REASONS.GITHUB_API_ERROR,
      );
    }
    const requestedSlug = `${owner}/${repo}`.toLowerCase();
    const renamedTo =
      repoData.full_name.toLowerCase() !== requestedSlug ? repoData.full_name : undefined;
    const [canonOwner, canonRepo] = repoData.full_name.split("/");
    const canonicalApiBase = `${GITHUB_API_BASE}/repos/${encodeURIComponent(canonOwner)}/${encodeURIComponent(canonRepo)}`;

    const [languagesRes, readmeRes, blobRes] = await Promise.all([
      fetchGitHubApi(`${canonicalApiBase}/languages`, fetchFn, headers, timeoutMs).catch(() => null),
      fetchGitHubApi(`${canonicalApiBase}/readme`, fetchFn, headers, timeoutMs).catch(() => null),
      blobRef && blobPath
        ? fetchGitHubApi(
            `${canonicalApiBase}/contents/${encodeURI(blobPath)}?ref=${encodeURIComponent(blobRef)}`,
            fetchFn,
            headers,
            timeoutMs,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    let languages: Record<string, number> = {};
    if (languagesRes?.ok) {
      const langParsed = GitHubLanguagesApiSchema.safeParse(await languagesRes.json());
      if (langParsed.success) {
        languages = toLanguagePercentages(langParsed.data);
      }
    }

    const hasReadme = readmeRes?.status === 404 ? false : true;
    const repoMeta: GitHubRepoMeta = {
      fullName: repoData.full_name,
      archived: repoData.archived,
      hasReadme,
      pushedAt: repoData.pushed_at,
      primaryLanguage: repoData.language,
      languages,
      sizeKb: repoData.size,
      renamedTo,
    };

    const extra: Partial<CheckResult> = {
      httpStatus: 200,
      repoMeta,
      finalUrl: renamedTo ? `https://github.com/${renamedTo}` : undefined,
    };

    if (blobRes && blobRes.status === 404) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "DEAD",
        VERDICT_REASONS.GITHUB_BLOB_NOT_FOUND,
        { ...extra, httpStatus: 404 },
      );
    }

    if (renamedTo) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "WARNING",
        `Repository was renamed to ${renamedTo} — update your link`,
        extra,
      );
    }

    if (repoData.archived) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "WARNING",
        VERDICT_REASONS.GITHUB_ARCHIVED,
        extra,
      );
    }

    if (repoData.size === 0) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "WARNING",
        VERDICT_REASONS.GITHUB_EMPTY,
        extra,
      );
    }

    if (readmeRes?.status === 404) {
      return buildGitHubCheckResult(
        link,
        now() - startedAt,
        "WARNING",
        VERDICT_REASONS.GITHUB_NO_README,
        extra,
      );
    }

    return buildGitHubCheckResult(
      link,
      now() - startedAt,
      "HEALTHY",
      VERDICT_REASONS.GITHUB_HEALTHY,
      extra,
    );
  } catch {
    return buildGitHubCheckResult(
      link,
      now() - startedAt,
      "UNVERIFIED",
      VERDICT_REASONS.GITHUB_API_ERROR,
    );
  }
}
