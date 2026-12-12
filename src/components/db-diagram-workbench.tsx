"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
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
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!input.trim()) {
        setResult({});
        setPending(false);
        return;
      }
      try {
        const { dbDiagram } = await import("@/lib/tools/db-diagram");
        const graph = dbDiagram(input);
        if (active) setResult({ graph });
      } catch (error) {
        const detail = error as {
          message?: string;
          diags?: { message: string }[];
        };
        if (active)
          setResult({
            error:
              detail.diags?.map((diag) => diag.message).join("\n") ||
              detail.message ||
              String(error),
          });
      } finally {
        if (active) setPending(false);
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [input]);
  const change = (value: string) => {
    setPending(Boolean(value.trim()));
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
            <Button
              variant="outline"
              onClick={async () => {
                const { DB_EXAMPLE } = await import("@/lib/tools/db-diagram");
                change(DB_EXAMPLE);
              }}
            >
              {w("example")}
            </Button>
            <Button
              variant="outline"
              disabled={!input}
              onClick={() => change("")}
            >
              {w("clear")}
            </Button>
            <Button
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
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t("dbHelp")}</p>
          <p className="text-xs text-muted-foreground">{w("privacy")}</p>
        </div>
        <div className="grid min-w-0 gap-3" aria-busy={pending}>
          <p className="text-sm font-medium">{t("live")}</p>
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
