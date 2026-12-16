"use client";

import { afterNextPaint } from "@/lib/next-paint";
import { ActionButton } from "@/components/ui/action-button";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DB_EXAMPLE } from "@/lib/tools/db-example";
import { DiagramCanvas } from "./diagram-canvas";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import type { Diagram } from "@/lib/tools/diagram";
import type { ToolDefinition } from "@/lib/tools/types";
import { useUsage } from "@/lib/usage";

export function DbDiagramWorkbench({ tool }: { tool: ToolDefinition }) {
  const t = useTranslations("diagram"),
    w = useTranslations("workbench"),
    names = useTranslations("toolName"),
    descriptions = useTranslations("toolDescription");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<{ graph?: Diagram; error?: string }>({});
  const [pending, setPending] = useState(false);
  const { recordUsage } = useUsage();
  const revision = useRef<symbol | null>(null);
  useEffect(() => {
    return () => {
      revision.current = null;
    };
  }, []);

  const generate = async () => {
    if (pending || !input.trim()) return;
    const request = Symbol();
    revision.current = request;
    setPending(true);
    try {
      await afterNextPaint();
      const { dbDiagram } = await import("@/lib/tools/db-diagram");
      if (request !== revision.current) return;
      const graph = dbDiagram(input);
      setResult({ graph });
    } catch (error) {
      if (request !== revision.current) return;
      const detail = error as { diags?: { message: string }[] };
      setResult({
        error:
          detail.diags?.map((diag) => diag.message).join("\n") ||
          (error instanceof Error ? error.message : String(error)),
      });
    } finally {
      if (request === revision.current) setPending(false);
    }
  };
  const change = (value: string) => {
    revision.current = null;
    setPending(false);
    setResult({});
    setInput(value);
  };
  return (
    <section className="grid gap-6">
      <header className="border-b pb-5">
        <h1 className="text-3xl font-semibold">{names(tool.slug)}</h1>
        <p className="mt-1 text-muted-foreground">{descriptions(tool.slug)}</p>
      </header>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(260px,1fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 gap-3">
          <label htmlFor="dbml-input" className="text-sm font-medium">
            DBML
          </label>
          <Textarea
            id="dbml-input"
            className="min-h-[560px] font-mono text-sm"
            value={input}
            onChange={(event) => change(event.target.value)}
            spellCheck={false}
            placeholder={"Table users {\n  id integer [pk]\n}"}
            aria-invalid={Boolean(result.error)}
          />
          <div className="flex flex-wrap gap-2">
            <ActionButton
              disabled={!input.trim() || pending}
              onClick={generate}
            >
              {t("generate")}
            </ActionButton>
            <Button variant="outline" onClick={() => change(DB_EXAMPLE)}>
              {w("example")}
            </Button>
            <Button
              variant="outline"
              disabled={!input}
              onClick={() => change("")}
            >
              {w("clear")}
            </Button>
            <ActionButton
              variant="outline"
              disabled={!result.graph || pending}
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([input], { type: "text/plain;charset=utf-8" }),
                );
                const link = document.createElement("a");
                link.href = url;
                link.download = "schema.dbml";
                link.click();
                URL.revokeObjectURL(url);
                void recordUsage(tool.slug);
              }}
            >
              {t("downloadDbml")}
            </ActionButton>
          </div>
          <p className="text-xs text-muted-foreground">{t("dbHelp")}</p>
          <p className="text-xs text-muted-foreground">{w("privacy")}</p>
        </div>
        <div className="grid min-w-0 gap-3" aria-busy={pending}>
          <p className="text-sm font-medium">{t("dbPreview")}</p>
          {pending ? (
            <p role="status" className="p-8 text-muted-foreground">
              {t("loading")}
            </p>
          ) : result.error ? (
            <div
              role="alert"
              className="whitespace-pre-wrap break-words rounded-lg border border-destructive p-4 text-sm"
            >
              <p>{t("invalid")}</p>
              {result.error}
            </div>
          ) : result.graph ? (
            <DiagramCanvas key={input} graph={result.graph} />
          ) : (
            <p className="rounded-lg border p-8 text-muted-foreground">
              {t("dbEmpty")}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
