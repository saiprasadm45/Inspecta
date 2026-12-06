"use client";

import { AlertTriangle, ArrowRight, RotateCcw } from "lucide-react";
import { useState } from "react";
import { ConfirmLinkRow, type EditableLinkRow } from "@/components/ConfirmLinkRow";
import { Button } from "@/components/ui/button";
import { UPLOAD_ERRORS } from "@/lib/constants";
import { classifyLink, type ExtractedLink } from "@/lib/linkClassifier";
import { assessDocumentRelevance } from "@/lib/resumeRelevance";
import { validateEditableLinkInput } from "@/lib/uploadValidation";

export type ConfirmLinksListProps = {
  fileName: string;
  extractedText?: string;
  links: ExtractedLink[];
  truncatedLinkCount: number;
  onConfirm: (confirmedLinks: ExtractedLink[]) => void;
  onReset: () => void;
};

export function ConfirmLinksList({
  fileName,
  extractedText = "",
  links,
  truncatedLinkCount,
  onConfirm,
  onReset,
}: ConfirmLinksListProps) {
  const [rows, setRows] = useState<EditableLinkRow[]>(() =>
    links.map((link) => ({
      link,
      included: true,
      editing: false,
      draftUrl: link.url,
      editError: null,
    })),
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fuzzyCount = rows.filter((r) => r.link.needsConfirmation).length;
  const selectedRows = rows.filter((r) => r.included);
  const relevance = assessDocumentRelevance(extractedText, rows.map((r) => r.link));

  function toggleRow(id: string) {
    setSubmitError(null);
    setRows((prev) =>
      prev.map((row) => (row.link.id === id ? { ...row, included: !row.included } : row)),
    );
  }

  function removeRow(id: string) {
    setSubmitError(null);
    setRows((prev) => prev.filter((row) => row.link.id !== id));
  }

  function startEditing(id: string) {
    setRows((prev) =>
      prev.map((row) =>
        row.link.id === id
          ? { ...row, editing: true, draftUrl: row.link.url, editError: null }
          : row,
      ),
    );
  }

  function updateDraft(id: string, value: string) {
    setRows((prev) =>
      prev.map((row) => (row.link.id === id ? { ...row, draftUrl: value, editError: null } : row)),
    );
  }

  function saveEdit(id: string) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.link.id !== id) {
          return row;
        }
        const normalizedUrl = validateEditableLinkInput(row.draftUrl);
        if (!normalizedUrl) {
          return { ...row, editError: UPLOAD_ERRORS.INVALID_LINK_URL };
        }
        const host = normalizedUrl.startsWith("mailto:")
          ? normalizedUrl.slice("mailto:".length).split("@")[1] ?? row.link.host
          : new URL(normalizedUrl).hostname.toLowerCase();

        return {
          ...row,
          editing: false,
          editError: null,
          link: {
            ...row.link,
            url: normalizedUrl,
            host,
            linkType: classifyLink(normalizedUrl, {
              anchorText: row.link.anchorText,
              contextText: row.link.contextText,
            }),
            extractedFrom: "user",
            needsConfirmation: false,
          },
        };
      }),
    );
  }

  function handleConfirm() {
    if (selectedRows.length === 0) {
      setSubmitError(UPLOAD_ERRORS.NO_LINKS_SELECTED);
      return;
    }
    onConfirm(selectedRows.map((row) => row.link));
  }

  if (links.length === 0) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-card p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface text-warning">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-foreground">
            No links found in {fileName}
          </h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {relevance.emptyLinksReason}
          </p>
        </div>
        <Button variant="secondary" onClick={onReset}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Try another resume</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 text-left">
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-semibold text-foreground">Confirm these links</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {fuzzyCount > 0
              ? `${fuzzyCount} link${fuzzyCount === 1 ? " was" : "s were"} extracted from plain text — fix any wrapping issues before scanning.`
              : `Review the ${rows.length} links extracted from ${fileName}.`}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Change file</span>
        </Button>
      </div>

      {relevance.nonResumeWarning ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{relevance.nonResumeWarning}</span>
        </div>
      ) : null}

      {truncatedLinkCount > 0 ? (
        <p className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm text-muted-foreground">
          Showing the first 50 links found ({truncatedLinkCount} additional links omitted).
        </p>
      ) : null}

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {rows.map((row) => (
          <ConfirmLinkRow
            key={row.link.id}
            row={row}
            onToggle={toggleRow}
            onStartEdit={startEditing}
            onDraftChange={updateDraft}
            onSaveEdit={saveEdit}
            onRemove={removeRow}
          />
        ))}
      </ul>

      {submitError ? (
        <p role="alert" className="text-sm text-destructive-text">
          {submitError}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button onClick={handleConfirm} className="w-full sm:w-auto">
          <span className="tabular-nums">
            Confirm {selectedRows.length} link{selectedRows.length === 1 ? "" : "s"}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
