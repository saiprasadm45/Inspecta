"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { ConfirmLinksList } from "@/components/ConfirmLinksList";
import { UploadZone } from "@/components/UploadZone";
import type { ExtractedLink } from "@/lib/linkClassifier";
import { useScanStore } from "@/lib/scanStore";

export function UploadWorkspace() {
  const router = useRouter();
  const {
    fileName,
    extractedText,
    extractedLinks,
    truncatedLinkCount,
    setExtractionResult,
    setConfirmedLinks,
    resetSession,
  } = useScanStore();

  function handleConfirm(links: ExtractedLink[]) {
    setConfirmedLinks(links);
    router.push("/scan");
  }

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

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="w-full"
    >
      <ConfirmLinksList
        fileName={fileName}
        extractedText={extractedText}
        links={extractedLinks}
        truncatedLinkCount={truncatedLinkCount}
        onConfirm={handleConfirm}
        onReset={resetSession}
      />
    </motion.div>
  );
}
