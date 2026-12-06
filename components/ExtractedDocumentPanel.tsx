"use client";

import { ChevronDown, ChevronUp, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { segmentResumeText } from "@/lib/textHighlighter";
import type { LinkType } from "@/lib/types";
import { cn } from "@/lib/utils";

const LINK_HIGHLIGHT_STYLES: Record<LinkType, string> = {
  EMAIL: "border-verified/40 bg-verified/15 text-accent-text",
  GITHUB_REPO: "border-primary-hover/50 bg-primary/15 text-accent-text",
  LIVE_DEMO: "border-warning/40 bg-warning/15 text-warning",
  PORTFOLIO: "border-verified/30 bg-verified/10 text-foreground",
  LINKEDIN: "border-border bg-surface-hover text-foreground",
  OTHER_SOCIAL: "border-border bg-surface text-muted-foreground",
  DOCS: "border-border bg-surface text-foreground",
  UNKNOWN: "border-border bg-surface text-muted-foreground",
};

const LEGEND_ITEMS: Array<{ type: LinkType; label: string }> = [
  { type: "GITHUB_REPO", label: "GitHub" },
  { type: "LIVE_DEMO", label: "Live Demo" },
  { type: "EMAIL", label: "Email" },
  { type: "PORTFOLIO", label: "Portfolio" },
  { type: "LINKEDIN", label: "LinkedIn" },
];

export type ExtractedDocumentPanelProps = {
  extractedText: string;
  links: ExtractedLink[];
};

export function ExtractedDocumentPanel({ extractedText, links }: ExtractedDocumentPanelProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const segments = useMemo(
    () => segmentResumeText(extractedText, links),
    [extractedText, links],
  );

  return (
    <section
      aria-label="Extracted Document"
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-5 py-4">
        <div className="flex items-center gap-2.5">
          <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <h1 className="font-display text-lg font-semibold text-foreground">
            Extracted Document
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge>{links.length} links</Badge>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
          >
            <span>{mobileOpen ? "Hide text" : "Show text"}</span>
            {mobileOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      <div className={cn("space-y-4 p-5 sm:p-6", mobileOpen ? "block" : "hidden lg:block")}>
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          {LEGEND_ITEMS.map((item) => (
            <span
              key={item.type}
              className={cn(
                "rounded border px-2 py-0.5 font-mono text-xs",
                LINK_HIGHLIGHT_STYLES[item.type],
              )}
            >
              {item.label}
            </span>
          ))}
        </div>

        {segments.length > 0 ? (
          <div className="max-h-[560px] overflow-y-auto whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-foreground">
            {segments.map((segment, index) =>
              segment.link ? (
                <mark
                  key={`${segment.link.id}-${index}`}
                  className={cn(
                    "rounded border px-1.5 py-0.5 font-mono text-xs",
                    LINK_HIGHLIGHT_STYLES[segment.link.linkType],
                  )}
                >
                  {segment.text}
                </mark>
              ) : (
                <span key={index}>{segment.text}</span>
              ),
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No plain text preview available for this document.
          </p>
        )}
      </div>
    </section>
  );
}
