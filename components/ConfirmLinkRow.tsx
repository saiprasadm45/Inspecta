"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ExtractedLink } from "@/lib/linkClassifier";
import type { LinkType } from "@/lib/types";
import { cn } from "@/lib/utils";

const LINK_TYPE_LABELS: Record<LinkType, string> = {
  EMAIL: "Email",
  GITHUB_REPO: "GitHub Repo",
  LIVE_DEMO: "Live Demo",
  PORTFOLIO: "Portfolio",
  LINKEDIN: "LinkedIn",
  OTHER_SOCIAL: "Social",
  DOCS: "Docs",
  UNKNOWN: "Link",
};

export type EditableLinkRow = {
  link: ExtractedLink;
  included: boolean;
  editing: boolean;
  draftUrl: string;
  editError: string | null;
};

type ConfirmLinkRowProps = {
  row: EditableLinkRow;
  onToggle: (id: string) => void;
  onStartEdit: (id: string) => void;
  onDraftChange: (id: string, value: string) => void;
  onSaveEdit: (id: string) => void;
  onRemove: (id: string) => void;
};

export function ConfirmLinkRow({
  row,
  onToggle,
  onStartEdit,
  onDraftChange,
  onSaveEdit,
  onRemove,
}: ConfirmLinkRowProps) {
  const { link, included, editing, draftUrl, editError } = row;

  return (
    <li
      className={cn(
        "flex flex-col gap-3 p-4 transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between",
        included ? "hover:bg-surface-hover" : "opacity-60",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <label className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-surface">
          <input
            type="checkbox"
            checked={included}
            onChange={() => onToggle(link.id)}
            aria-label={`Include ${link.url}`}
            className="h-5 w-5 cursor-pointer rounded border border-border bg-surface accent-primary"
          />
        </label>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{LINK_TYPE_LABELS[link.linkType]}</Badge>
            {link.needsConfirmation ? (
              <Badge tone="warning">Needs review</Badge>
            ) : (
              <Badge tone="verified">Embedded</Badge>
            )}
          </div>

          {editing ? (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftUrl}
                  onChange={(event) => onDraftChange(link.id, event.target.value)}
                  aria-label="Edit link URL"
                  className="min-h-[44px] w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:border-primary-hover focus-visible:outline-none"
                />
                <Button
                  size="icon"
                  variant="primary"
                  onClick={() => onSaveEdit(link.id)}
                  aria-label="Save link URL"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              {editError ? <p className="text-sm text-destructive-text">{editError}</p> : null}
            </div>
          ) : (
            <p className="break-all text-sm font-medium text-foreground">{link.url}</p>
          )}
        </div>
      </div>

      {!editing ? (
        <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onStartEdit(link.id)}
            aria-label={`Edit ${link.url}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onRemove(link.id)}
            aria-label={`Remove ${link.url}`}
            className="hover:text-destructive-text"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </li>
  );
}
