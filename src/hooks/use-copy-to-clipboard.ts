"use client";

import { useActionScope } from "@/components/ui/action-scope";
import { useTranslations } from "next-intl";
import { toast } from "@/components/ui/toast";

export function useCopyToClipboard() {
  const { getSignal } = useActionScope();
  const t = useTranslations("workbench");

  return async (value: string) => {
    const signal = getSignal();
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      if (signal.aborted) return;
      toast.add({ type: "error", title: t("copyFailed") });
      return;
    }
    if (signal.aborted) return;
    toast.add({ type: "success", title: t("copied") });
  };
}
