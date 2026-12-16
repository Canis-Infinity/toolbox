"use client";

import { ActionButton } from "@/components/ui/action-button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";

import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function CodeBlock({
  code,
  language,
  compact = false,
  large = false,
  hideToolbar = false,
}: {
  code: string;
  language: string;
  compact?: boolean;
  large?: boolean;
  hideToolbar?: boolean;
}) {
  const copy = useCopyToClipboard();
  const t = useTranslations("workbench");
  const lines = code ? code.split("\n") : [""];

  return (
    <div className="grid gap-2">
      {!hideToolbar ? (
        <div className="flex items-center justify-between">
          <Badge variant="outline">{language}</Badge>
          <ActionButton
            variant="outline"
            type="button"
            onClick={() => copy(code)}
          >
            <Copy size={16} /> {t("copy")}
          </ActionButton>
        </div>
      ) : null}
      <pre
        className={cn(
          "code",
          hideToolbar
            ? "min-h-[480px]"
            : compact
            ? "min-h-24"
            : large
            ? "min-h-80"
            : "min-h-40",
        )}
        aria-label={`${language} output`}
      >
        {lines.map((line, index) => (
          <span className="code-line" key={`${index}-${line}`}>
            <span className="line-no">{index + 1}</span>
            <code>{line || " "}</code>
          </span>
        ))}
      </pre>
    </div>
  );
}
