"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, FileText, Lock, UploadCloud, X } from "lucide-react";
import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UPLOAD_ERRORS } from "@/lib/constants";
import {
  ExtractApiResponseSchema,
  formatBytes,
  UploadFormSchema,
  type ExtractApiResponse,
  type UploadFormValues,
} from "@/lib/uploadValidation";
import { cn } from "@/lib/utils";

export type UploadZoneProps = {
  onExtracted: (result: ExtractApiResponse) => void;
  className?: string;
};

export function UploadZone({ onExtracted, className }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<UploadFormValues>({
    resolver: zodResolver(UploadFormSchema),
    mode: "onChange",
  });

  const selectedFile = useWatch({ control, name: "file" });
  const displayError = errors.file?.message ?? serverError;

  function applyFile(file: File | undefined) {
    setServerError(null);
    setValue("file", file, { shouldValidate: true, shouldDirty: true });
  }

  function clearSelectedFile() {
    setServerError(null);
    setValue("file", undefined, { shouldValidate: false });
    clearErrors("file");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const dropped = event.dataTransfer.files[0];
    if (dropped) {
      applyFile(dropped);
    }
  }

  function handleZoneKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  }

  async function onSubmit(values: UploadFormValues) {
    if (!values.file) {
      return;
    }
    setServerError(null);

    const body = new FormData();
    body.append("file", values.file);

    try {
      const response = await fetch("/api/extract", { method: "POST", body });
      const payload: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof (payload as { error: unknown }).error === "string"
            ? (payload as { error: string }).error
            : UPLOAD_ERRORS.EXTRACT_FAILED;
        setServerError(message);
        return;
      }

      const parsed = ExtractApiResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setServerError(UPLOAD_ERRORS.EXTRACT_FAILED);
        return;
      }

      onExtracted(parsed.data);
    } catch {
      setServerError(UPLOAD_ERRORS.EXTRACT_FAILED);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={cn("w-full space-y-4", className)} noValidate>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        aria-label="Choose a PDF or DOCX resume file"
        onChange={(event) => applyFile(event.target.files?.[0])}
      />

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload or drag and drop your resume in DOCX or PDF"
        aria-describedby={displayError ? "upload-zone-error" : undefined}
        aria-busy={isSubmitting}
        onClick={() => inputRef.current?.click()}
        onKeyDown={handleZoneKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card p-8 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover sm:p-10",
          isDragging ? "border-primary-hover bg-surface-hover" : "hover:border-primary-hover hover:bg-surface-hover",
        )}
      >
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface text-accent-text">
          <UploadCloud className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-base font-medium text-foreground">
          Drop your resume here, or click to browse
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          PDF or DOCX · Max 5 MB · Up to 5 PDF pages
        </p>
        <div className="mt-5 flex items-center justify-center gap-2">
          <Badge>
            <span className="h-1.5 w-1.5 rounded-full bg-verified" aria-hidden="true" />
            PDF
          </Badge>
          <Badge>
            <span className="h-1.5 w-1.5 rounded-full bg-verified" aria-hidden="true" />
            DOCX
          </Badge>
        </div>
      </div>

      {displayError ? (
        <div
          id="upload-zone-error"
          role="alert"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-left text-sm text-destructive-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{displayError}</span>
        </div>
      ) : null}

      {selectedFile && !errors.file ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-left">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent-text">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-mono text-sm font-medium text-foreground">
                {selectedFile.name}
              </p>
              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                {formatBytes(selectedFile.size)}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={clearSelectedFile}
            aria-label="Remove selected file"
            className="hover:text-destructive-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-4 pt-1">
        <p className="flex items-center justify-center gap-2 font-mono text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
          <span>Your file is parsed in memory and never stored.</span>
        </p>

        <Button
          type="submit"
          disabled={!selectedFile || Boolean(errors.file) || isSubmitting}
          className="w-full sm:w-auto sm:min-w-[220px]"
        >
          <span>{isSubmitting ? "Extracting links..." : "Continue to review"}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
