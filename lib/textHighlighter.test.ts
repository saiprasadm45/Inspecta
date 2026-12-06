import { describe, expect, it } from "vitest";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { segmentResumeText } from "@/lib/textHighlighter";

const sampleLinks: ExtractedLink[] = [
  {
    id: "e1",
    url: "mailto:alice@gmail.com",
    rawUrl: "alice@gmail.com",
    host: "gmail.com",
    linkType: "EMAIL",
    extractedFrom: "regex",
    needsConfirmation: true,
  },
  {
    id: "g1",
    url: "https://github.com/alice/app",
    rawUrl: "github.com/alice/app",
    host: "github.com",
    linkType: "GITHUB_REPO",
    extractedFrom: "annotation",
    needsConfirmation: false,
  },
];

describe("segmentResumeText", () => {
  it("splits resume text into plain and link-highlighted segments safely", () => {
    const text = "Contact alice@gmail.com or inspect github.com/alice/app today.";
    const segments = segmentResumeText(text, sampleLinks);

    expect(segments).toHaveLength(5);
    expect(segments[0]).toEqual({ text: "Contact " });
    expect(segments[1].text).toBe("alice@gmail.com");
    expect(segments[1].link?.id).toBe("e1");
    expect(segments[2]).toEqual({ text: " or inspect " });
    expect(segments[3].text).toBe("github.com/alice/app");
    expect(segments[3].link?.id).toBe("g1");
    expect(segments[4]).toEqual({ text: " today." });
  });

  it("handles empty text or empty link lists cleanly", () => {
    expect(segmentResumeText("", sampleLinks)).toEqual([]);
    expect(segmentResumeText("Plain resume", [])).toEqual([{ text: "Plain resume" }]);
  });
});
