import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  describeProofScore,
  formatAuditTimestamp,
  formatLanguageSummary,
} from "@/lib/reportHelpers";

describe("reportHelpers", () => {
  it("describes Proof Score outcomes accurately", () => {
    expect(
      describeProofScore(100, {
        total: 4,
        healthy: 4,
        warning: 0,
        dead: 0,
        botProtected: 0,
        unverified: 0,
      }),
    ).toContain("High verifiability");

    expect(
      describeProofScore(75, {
        total: 4,
        healthy: 3,
        warning: 0,
        dead: 1,
        botProtected: 0,
        unverified: 0,
      }),
    ).toContain("1 confirmed dead link");
  });

  it("formats sorted top languages and timestamps", () => {
    expect(formatLanguageSummary({ CSS: 12.5, TypeScript: 80.1, HTML: 7.4 })).toBe(
      "TypeScript 80.1% · CSS 12.5% · HTML 7.4%",
    );
    expect(formatLanguageSummary({})).toBe("No language breakdown reported");
    expect(formatAuditTimestamp("2026-12-06T12:00:00Z")).toContain("2026");
  });

  it("includes dedicated ink-friendly print stylesheet rules in globals.css", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toContain("@media print");
    expect(css).toContain(".no-print");
    expect(css).toContain("#ffffff");
    expect(css).toContain("break-inside: avoid");
  });
});
