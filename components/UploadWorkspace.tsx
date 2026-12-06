"use client";

import { motion } from "framer-motion";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { ConfirmLinksList } from "@/components/ConfirmLinksList";
import { Button } from "@/components/ui/button";
import { UploadZone } from "@/components/UploadZone";
import { useScanStore } from "@/lib/scanStore";

export function UploadWorkspace() {
  const {
    fileName,
    extractedLinks,
    confirmedLinks,
    truncatedLinkCount,
    isConfirmed,
    setExtractionResult,
    setConfirmedLinks,
    reopenConfirmation,
    resetSession,
  } = useScanStore();

  if (!fileName) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="w-full"
      >
        <UploadZone onExtracted={setExtractionResult} />
      </motion.div>
    );
  }

  if (!isConfirmed) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="w-full"
      >
        <ConfirmLinksList
          fileName={fileName}
          links={extractedLinks}
          truncatedLinkCount={truncatedLinkCount}
          onConfirm={setConfirmedLinks}
          onReset={resetSession}
        />
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="w-full rounded-xl border border-border bg-card p-6 text-left space-y-4"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {confirmedLinks.length} link{confirmedLinks.length === 1 ? "" : "s"} confirmed for{" "}
            {fileName}
          </h2>
          <p className="text-sm text-muted-foreground">
            Links are queued in memory for verification. Live link checks will run here once the
            verification stream is connected.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={reopenConfirmation}>
          Edit confirmed links
        </Button>
        <Button variant="ghost" onClick={resetSession}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Scan another resume</span>
        </Button>
      </div>
    </motion.div>
  );
}
