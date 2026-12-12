"use client";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
export function FileProcessingNotice({ kind }: { kind: string }) {
  const t = useTranslations("files");
  return (
    <aside
      aria-label={t("help.privacyTitle")}
      className="flex items-start gap-3 rounded-xl border bg-muted/20 p-4"
    >
      <ShieldCheck className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 text-sm">
        <h2 className="text-sm font-medium">{t("help.privacyTitle")}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {t(
            kind === "image"
              ? "localPrivacy"
              : kind === "pdf"
              ? "help.pdfPrivacy"
              : "help.server"
          )}
        </p>
      </div>
    </aside>
  );
}
