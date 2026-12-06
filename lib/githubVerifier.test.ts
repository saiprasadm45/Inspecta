import { describe, expect, it, vi } from "vitest";
import { VERDICT_REASONS } from "@/lib/constants";
import { parseGitHubRepoUrl, verifyGitHubRepo } from "@/lib/githubVerifier";
import type { ExtractedLink } from "@/lib/linkClassifier";

function makeRepoLink(url: string): ExtractedLink {
  return {
    id: `gh-${url}`,
    url,
    rawUrl: url,
    host: "github.com",
    linkType: "GITHUB_REPO",
    extractedFrom: "annotation",
    needsConfirmation: false,
  };
}

describe("parseGitHubRepoUrl", () => {
  it("parses owner, repo, .git suffix, and blob/tree paths", () => {
    expect(parseGitHubRepoUrl("https://github.com/alice/inspecta")).toEqual({
      owner: "alice",
      repo: "inspecta",
    });
    expect(parseGitHubRepoUrl("https://www.github.com/alice/inspecta.git")).toEqual({
      owner: "alice",
      repo: "inspecta",
    });
    expect(
      parseGitHubRepoUrl("https://github.com/alice/inspecta/blob/main/src/app.ts"),
    ).toEqual({
      owner: "alice",
      repo: "inspecta",
      blobRef: "main",
      blobPath: "src/app.ts",
    });
    expect(parseGitHubRepoUrl("https://github.com/alice")).toBeNull();
  });
});

describe("verifyGitHubRepo", () => {
  it("verifies a healthy public repo, attaches PAT header, and computes language percentages", async () => {
    const fetchFn = vi.fn<typeof fetch>(async (input, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe("Bearer secret-pat");
      expect(headers["User-Agent"]).toContain("Inspecta");

      const url = String(input);
      if (url === "https://api.github.com/repos/alice/inspecta") {
        return Response.json({
          full_name: "alice/inspecta",
          archived: false,
          pushed_at: "2026-11-30T10:00:00Z",
          language: "TypeScript",
          size: 420,
        });
      }
      if (url === "https://api.github.com/repos/alice/inspecta/languages") {
        return Response.json({ TypeScript: 7500, CSS: 2500 });
      }
      if (url === "https://api.github.com/repos/alice/inspecta/readme") {
        return Response.json({ name: "README.md" });
      }
      return new Response("Not Found", { status: 404 });
    });

    const res = await verifyGitHubRepo(makeRepoLink("https://github.com/alice/inspecta"), {
      fetchFn,
      githubToken: "secret-pat",
    });

    expect(res.verdict).toBe("HEALTHY");
    expect(res.httpStatus).toBe(200);
    expect(res.repoMeta).toEqual({
      fullName: "alice/inspecta",
      archived: false,
      hasReadme: true,
      pushedAt: "2026-11-30T10:00:00Z",
      primaryLanguage: "TypeScript",
      languages: { TypeScript: 75, CSS: 25 },
      sizeKb: 420,
      renamedTo: undefined,
    });
  });

  it("omits Authorization header when anonymous and marks 404 as UNVERIFIED (private or deleted)", async () => {
    const fetchFn = vi.fn<typeof fetch>(async (_input, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
      return Response.json({ message: "Not Found" }, { status: 404 });
    });

    const res = await verifyGitHubRepo(makeRepoLink("https://github.com/alice/secret"), {
      fetchFn,
      githubToken: "",
    });

    expect(res.verdict).toBe("UNVERIFIED");
    expect(res.httpStatus).toBe(404);
    expect(res.reason).toBe(VERDICT_REASONS.GITHUB_PRIVATE_OR_DELETED);
  });

  it("degrades rate limits (403/429) and malformed API responses to UNVERIFIED", async () => {
    const rateLimited = vi.fn<typeof fetch>(
      async () => new Response("rate limit exceeded", { status: 429 }),
    );
    const limitedRes = await verifyGitHubRepo(makeRepoLink("https://github.com/alice/app"), {
      fetchFn: rateLimited,
      githubToken: "",
    });
    expect(limitedRes.verdict).toBe("UNVERIFIED");
    expect(limitedRes.reason).toBe(VERDICT_REASONS.GITHUB_RATE_LIMITED);

    const malformed = vi.fn<typeof fetch>(async () => Response.json({ unexpected: true }));
    const malformedRes = await verifyGitHubRepo(makeRepoLink("https://github.com/alice/app"), {
      fetchFn: malformed,
      githubToken: "",
    });
    expect(malformedRes.verdict).toBe("UNVERIFIED");
    expect(malformedRes.reason).toBe(VERDICT_REASONS.GITHUB_API_ERROR);
  });

  it("warns on archived repos, missing READMEs, and 301 renamed repos", async () => {
    const archivedFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith("/repos/alice/legacy")) {
        return Response.json({
          full_name: "alice/legacy",
          archived: true,
          pushed_at: "2024-01-01T00:00:00Z",
          language: "JavaScript",
          size: 100,
        });
      }
      if (url.endsWith("/languages")) return Response.json({ JavaScript: 1000 });
      return new Response(null, { status: 200 });
    });
    const archivedRes = await verifyGitHubRepo(makeRepoLink("https://github.com/alice/legacy"), {
      fetchFn: archivedFetch,
      githubToken: "",
    });
    expect(archivedRes.verdict).toBe("WARNING");
    expect(archivedRes.reason).toBe(VERDICT_REASONS.GITHUB_ARCHIVED);

    const noReadmeFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith("/repos/alice/noreadme")) {
        return Response.json({
          full_name: "alice/noreadme",
          archived: false,
          pushed_at: "2026-11-01T00:00:00Z",
          language: "Python",
          size: 80,
        });
      }
      if (url.endsWith("/languages")) return Response.json({ Python: 1000 });
      return Response.json({ message: "Not Found" }, { status: 404 });
    });
    const noReadmeRes = await verifyGitHubRepo(
      makeRepoLink("https://github.com/alice/noreadme"),
      { fetchFn: noReadmeFetch, githubToken: "" },
    );
    expect(noReadmeRes.verdict).toBe("WARNING");
    expect(noReadmeRes.repoMeta?.hasReadme).toBe(false);

    const renamedFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith("/repos/alice/old-repo")) {
        return new Response(null, {
          status: 301,
          headers: { location: "https://api.github.com/repos/alice/new-repo" },
        });
      }
      if (url.endsWith("/repos/alice/new-repo")) {
        return Response.json({
          full_name: "alice/new-repo",
          archived: false,
          pushed_at: "2026-11-15T00:00:00Z",
          language: "Go",
          size: 300,
        });
      }
      if (url.endsWith("/languages")) return Response.json({ Go: 2000 });
      return Response.json({ name: "README.md" });
    });
    const renamedRes = await verifyGitHubRepo(
      makeRepoLink("https://github.com/alice/old-repo"),
      { fetchFn: renamedFetch, githubToken: "" },
    );
    expect(renamedRes.verdict).toBe("WARNING");
    expect(renamedRes.repoMeta?.renamedTo).toBe("alice/new-repo");
    expect(renamedRes.finalUrl).toBe("https://github.com/alice/new-repo");
  });

  it("marks missing /blob file inside an existing public repo as DEAD", async () => {
    const blobMissingFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === "https://api.github.com/repos/alice/app") {
        return Response.json({
          full_name: "alice/app",
          archived: false,
          pushed_at: "2026-11-15T00:00:00Z",
          language: "TypeScript",
          size: 200,
        });
      }
      if (url.endsWith("/languages")) return Response.json({ TypeScript: 1000 });
      if (url.endsWith("/readme")) return Response.json({ name: "README.md" });
      if (url.includes("/contents/docs/missing.md")) {
        return Response.json({ message: "Not Found" }, { status: 404 });
      }
      return new Response(null, { status: 200 });
    });

    const res = await verifyGitHubRepo(
      makeRepoLink("https://github.com/alice/app/blob/main/docs/missing.md"),
      { fetchFn: blobMissingFetch, githubToken: "" },
    );
    expect(res.verdict).toBe("DEAD");
    expect(res.reason).toBe(VERDICT_REASONS.GITHUB_BLOB_NOT_FOUND);
  });
});
