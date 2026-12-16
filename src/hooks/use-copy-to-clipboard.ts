"use client";

import { useTranslations } from "next-intl";
import { toast } from "@/components/ui/toast";

export function useCopyToClipboard() {
  const t = useTranslations("workbench");

  return async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      toast.add({ type: "error", title: t("copyFailed") });
      return;
    }
    toast.add({ type: "success", title: t("copied") });
  };
}
