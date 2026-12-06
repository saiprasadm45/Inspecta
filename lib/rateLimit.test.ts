import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimitForTests } from "@/lib/rateLimit";

describe("checkRateLimit", () => {
  beforeEach(() => {
    resetRateLimitForTests();
  });

  it("allows 5 scans per hour per IP and blocks the 6th until the window slides", () => {
    const start = 1_000_000;
    for (let i = 0; i < 5; i++) {
      const res = checkRateLimit("203.0.113.10", start + i * 1000);
      expect(res.allowed).toBe(true);
    }

    const blocked = checkRateLimit("203.0.113.10", start + 10_000);
    expect(blocked.allowed).toBe(false);

    // Different IP stays unaffected.
    expect(checkRateLimit("203.0.113.11", start + 10_000).allowed).toBe(true);

    // After 1 hour, oldest entry expires.
    const afterHour = checkRateLimit("203.0.113.10", start + 60 * 60 * 1000 + 1);
    expect(afterHour.allowed).toBe(true);
  });
});
