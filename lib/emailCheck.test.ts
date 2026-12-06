import { describe, expect, it, vi } from "vitest";
import { VERDICT_REASONS } from "@/lib/constants";
import { checkEmail, inspectEmailAddress } from "@/lib/emailCheck";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { verifyUrl } from "@/lib/verifier";

function makeEmailLink(url: string): ExtractedLink {
  const cleaned = url.replace(/^mailto:/i, "");
  return {
    id: `email-${url}`,
    url,
    rawUrl: url,
    host: cleaned.split("@")[1] ?? "invalid",
    linkType: "EMAIL",
    extractedFrom: "annotation",
    needsConfirmation: false,
  };
}

describe("emailCheck", () => {
  it("validates clean email addresses with zero network calls", async () => {
    const fetchFn = vi.fn<typeof fetch>();
    const res = await verifyUrl(makeEmailLink("mailto:alice.dev+jobs@gmail.com"), { fetchFn });

    expect(fetchFn).not.toHaveBeenCalled();
    expect(res.verdict).toBe("HEALTHY");
    expect(res.latencyMs).toBe(0);
    expect(res.reason).toBe(VERDICT_REASONS.EMAIL_VALID);
  });

  it("detects common provider domain typos and suggests fixes", () => {
    const cases: Array<[string, string]> = [
      ["mailto:alice@gmal.com", "alice@gmail.com"],
      ["mailto:alice@gmai.com", "alice@gmail.com"],
      ["mailto:bob@hotmial.com", "bob@hotmail.com"],
      ["mailto:carol@yaho.com", "carol@yahoo.com"],
      ["mailto:dan@outlok.com", "dan@outlook.com"],
      ["mailto:eva@iclod.com", "eva@icloud.com"],
      ["mailto:frank@protonmal.com", "frank@protonmail.com"],
    ];

    for (const [input, expected] of cases) {
      const res = checkEmail(makeEmailLink(input));
      expect(res.verdict).toBe("WARNING");
      expect(res.emailSuggestion).toBe(expected);
      expect(res.reason).toContain(expected);
    }
  });

  it("flags malformed email addresses cleanly", () => {
    const invalidInputs = [
      "mailto:alice@invalid",
      "mailto:alice..bob@gmail.com",
      "mailto:.alice@gmail.com",
      "mailto:not-an-email",
    ];

    for (const input of invalidInputs) {
      expect(inspectEmailAddress(input).validFormat).toBe(false);
      const res = checkEmail(makeEmailLink(input));
      expect(res.verdict).toBe("WARNING");
      expect(res.reason).toBe(VERDICT_REASONS.EMAIL_INVALID);
    }
  });
});
