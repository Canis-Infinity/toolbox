"use client";
import { useTranslations } from "next-intl";
import { Info } from "lucide-react";
export function FileHelp({ kind }: { kind: string }) {
  const t = useTranslations("files");
  const lines = t.raw(`help.${kind}`) as string[];
  return (
    <aside aria-label={t("help.title")} className="mt-2 min-w-0 border-t pt-6">
      <div className="grid min-w-0 gap-4 lg:grid-cols-[180px_minmax(0,1fr)]">
        <h2 className="flex items-start gap-2 text-sm font-semibold">
          <Info className="size-4 text-muted-foreground" />
          {t("help.title")}
        </h2>
        <ul className="grid list-disc gap-x-8 gap-y-3 pl-5 text-sm leading-6 text-muted-foreground xl:grid-cols-2">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
