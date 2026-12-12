"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { DiagramCanvas } from "./diagram-canvas";
import { jsonDiagram } from "@/lib/tools/diagram";

export function JsonDiagram({ input }: { input: string }) {
  const t = useTranslations("diagram");
  const value = useDeferredValue(input);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const result = useMemo(() => {
    if (!value.trim()) return {};
    try {
      return { graph: jsonDiagram(value, collapsed) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [value, collapsed]);
  if (result.error)
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive p-4 text-sm"
      >
        <p>{t("invalid")}</p>
        <p className="mt-2 break-words font-mono">{result.error}</p>
      </div>
    );
  if (!result.graph)
    return (
      <p className="rounded-lg border p-8 text-sm text-muted-foreground">
        {t("jsonEmpty")}
      </p>
    );
  return (
    <DiagramCanvas
      graph={result.graph}
      collapsed={collapsed}
      onToggle={(id) =>
        setCollapsed((old) => {
          const next = new Set(old);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        })
      }
    />
  );
}
