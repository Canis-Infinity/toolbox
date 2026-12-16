"use client";

import { ActionButton } from "@/components/ui/action-button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";

import { useEffect, useMemo, useState } from "react";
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
  const [highlighter, setHighlighter] = useState<
    typeof import("@/lib/highlight-code") | null
  >(null);
  useEffect(() => {
    if (language === "text") return;
    let active = true;
    import("@/lib/highlight-code").then(
      (module) => {
        if (active) setHighlighter(module);
      },
      () => {
        if (active) setHighlighter(null);
      },
    );
    return () => {
      active = false;
    };
  }, [language]);
  const markup = useMemo(
    () => highlighter?.highlightCode(code, language),
    [code, language, highlighter],
  );
  const numbers = useMemo(
    () =>
      code
        .split("\n")
        .map((_, i) => i + 1)
        .join("\n"),
    [code],
  );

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
        <span className="line-no" aria-hidden="true">
          {numbers}
        </span>
        {markup == null ? (
          <code>{code}</code>
        ) : (
          <code dangerouslySetInnerHTML={{ __html: markup }} />
        )}
      </pre>
    </div>
  );
}
