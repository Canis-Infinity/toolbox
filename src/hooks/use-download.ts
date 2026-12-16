"use client";

import { useTranslations } from "next-intl";
import { toast } from "@/components/ui/toast";
import { downloadBlob } from "@/lib/browser-files";

export function useDownload() {
  const t = useTranslations("workbench");
  const notifyDownloadFailure = () => {
    toast.add({ type: "error", title: t("downloadFailed") });
  };

  const download = (blob: Blob, name: string) => {
    try {
      downloadBlob(blob, name);
    } catch {
      notifyDownloadFailure();
      return false;
    }
    toast.add({ type: "success", title: t("downloadStarted") });
    return true;
  };

  return { download, notifyDownloadFailure };
}
