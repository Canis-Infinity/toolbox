"use client";
import { useTranslations } from "next-intl";
import { Info } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
export function FileHelp({ kind }: { kind: string }) {
  const t = useTranslations("files");
  const lines = t.raw(`help.${kind}`) as string[];
  return (
    <aside aria-label={t("help.title")} className="mt-2 min-w-0 border-t">
      <Accordion>
        <AccordionItem value="format-help">
          <AccordionTrigger className="items-center gap-3 py-5 hover:no-underline">
            <span className="flex items-center gap-2 font-semibold">
              <Info
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              {t("help.title")}
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-6">
            <ul className="grid list-disc gap-x-8 gap-y-3 pl-5 text-sm leading-6 text-muted-foreground xl:grid-cols-2">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </aside>
  );
}
