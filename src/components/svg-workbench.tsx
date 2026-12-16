"use client";

import { useDownload } from "@/hooks/use-download";
import { useActionScope } from "@/components/ui/action-scope";
import { afterNextPaint } from "@/lib/next-paint";
import { ActionButton } from "@/components/ui/action-button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";

/* eslint-disable @next/next/no-img-element -- Blob/data URLs and opt-in remote previews must bypass image optimization. */

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import { ToolFileUpload } from "./tool-file-upload";
import { CodeBlock } from "./code-block";
import {
  prepareSvg,
  svgComponent,
  transformSvg,
  SVG_EXAMPLE,
} from "@/lib/tools/svg";
import { rasterize } from "@/lib/browser-files";

export function SvgWorkbench() {
  const { getSignal, cancel } = useActionScope();
  const { download, notifyDownloadFailure } = useDownload();
  const copy = useCopyToClipboard();
  const t = useTranslations("svg"),
    w = useTranslations("workbench");
  const [input, setInput] = useState("");
  const [uploaded, setUploaded] = useState<File[]>([]);
  const [tab, setTab] = useState("preview");
  const [background, setBackground] = useState("checker");
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [stats, setStats] = useState("");
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState({ width: 400, height: 400 });
  const result = useMemo(() => {
    try {
      return input.trim() ? prepareSvg(input) : null;
    } catch (error) {
      return { error: String(error) };
    }
  }, [input]);
  const source = result && "source" in result ? result.source : "";
  const dataUri = source
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`
    : "";
  const code = useMemo(() => {
    if (!source) return "";
    try {
      return tab === "react" || tab === "native"
        ? svgComponent(source, tab === "native")
        : tab === "uri"
        ? dataUri
        : source;
    } catch (error) {
      return String(error);
    }
  }, [source, tab, dataUri]);
  const load = (value: string) => {
    setInput(value);
    setStats("");
    setError("");
    try {
      const parsed = prepareSvg(value);
      setSize({ width: parsed.width, height: parsed.height });
    } catch {
      /* Inline validation displays errors. */
    }
  };
  const optimize = async (pretty: boolean) => {
    const signal = getSignal();
    setBusy(true);
    setError("");
    try {
      await afterNextPaint();
      if (signal.aborted) return;
      const { optimize } = await import("svgo/browser");
      if (signal.aborted) return;
      const output = optimize(source, {
        multipass: !pretty,
        plugins: pretty ? [] : ["preset-default"],
        js2svg: { pretty, indent: 2 },
      }).data;
      const before = new TextEncoder().encode(input).length,
        after = new TextEncoder().encode(output).length;
      setInput(output);
      setStats(
        `${before} → ${after} bytes (${Math.round(
          (after / before - 1) * 100,
        )}%)`,
      );
    } catch (error) {
      if (!signal.aborted) setError(String(error));
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };
  return (
    <section className="grid gap-5">
      <header className="border-b pb-5">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("description")}</p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton
          disabled={!source || busy}
          onClick={() => optimize(false)}
        >
          {t("optimize")}
        </ActionButton>
        <ActionButton
          variant="outline"
          disabled={!source || busy}
          onClick={() => optimize(true)}
        >
          {t("pretty")}
        </ActionButton>
        <Button
          variant="outline"
          onClick={() => {
            setUploaded([]);
            load(SVG_EXAMPLE);
          }}
        >
          {w("example")}
        </Button>
        <Button
          variant="outline"
          disabled={!input && !uploaded.length && !busy}
          onClick={() => {
            cancel();
            setBusy(false);
            setUploaded([]);
            load("");
          }}
        >
          {w("clear")}
        </Button>
        <span className="text-sm tabular-nums">{stats}</span>
      </div>
      <ToolFileUpload
        value={uploaded}
        accept=".svg,image/svg+xml"
        maxSize={1024 * 1024}
        disabled={busy}
        onError={setError}
        onChange={(files) => {
          cancel();
          const signal = getSignal();
          setUploaded(files);
          if (files[0])
            void files[0]
              .text()
              .then((value) => {
                if (!signal.aborted) load(value);
              })
              .catch((error) => {
                if (!signal.aborted) setError(String(error));
              });
          else load("");
        }}
      />
      <div className="flex flex-wrap gap-2">
        {(["rotate", "horizontal", "vertical"] as const).map((operation) => (
          <ActionButton
            key={operation}
            size="sm"
            variant="outline"
            disabled={!source || busy}
            onClick={() => {
              try {
                load(transformSvg(source, operation));
              } catch (error) {
                setError(String(error));
              }
            }}
          >
            {t(operation)}
          </ActionButton>
        ))}
        <ActionButton
          size="sm"
          variant="outline"
          disabled={!source}
          onClick={() => copy(source)}
        >
          {w("copy")} SVG
        </ActionButton>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="grid gap-2">
          <label htmlFor="svg-source" className="text-sm font-medium">
            SVG
          </label>
          <Textarea
            id="svg-source"
            className="min-h-[540px] font-mono text-sm"
            spellCheck={false}
            value={input}
            onChange={(event) => load(event.target.value)}
          />
        </div>
        <div className="grid min-w-0 content-start gap-3">
          <h2 className="text-sm font-medium">{w("output")}</h2>
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label={t("output")}
          >
            {[
              ["preview", t("preview")],
              ["react", "React"],
              ["native", "React Native"],
              ["png", "PNG"],
              ["uri", "Data URI"],
            ].map(([value, label]) => (
              <Button
                key={value}
                variant={tab === value ? "default" : "outline"}
                size="sm"
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {source && (tab === "preview" || tab === "png") ? (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setZoom(Math.max(0.1, zoom - 0.25))}
                >
                  −
                </Button>
                <span className="text-sm">{Math.round(zoom * 100)}%</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setZoom(Math.min(4, zoom + 0.25))}
                >
                  +
                </Button>
                <Button size="sm" variant="outline" onClick={() => setZoom(1)}>
                  100%
                </Button>
                {["checker", "#ffffff", "#1a1a1a", "#9ca3af"].map((color) => (
                  <button
                    key={color}
                    title={color}
                    aria-label={`${t("background")} ${color}`}
                    className="size-7 rounded border"
                    style={{
                      backgroundColor:
                        color === "checker" ? "transparent" : color,
                    }}
                    onClick={() => setBackground(color)}
                  >
                    {color === "checker" ? "▦" : ""}
                  </button>
                ))}
              </div>
              <div
                className="grid h-[440px] place-items-center overflow-auto rounded-lg border p-6"
                style={
                  background === "checker"
                    ? {
                        backgroundImage:
                          "conic-gradient(#ddd 25%, #fff 0 50%, #ddd 0 75%, #fff 0)",
                        backgroundSize: "20px 20px",
                      }
                    : { backgroundColor: background }
                }
              >
                {/* SVG is loaded as an image, never inserted as active HTML. */}
                <img
                  src={dataUri}
                  alt={t("preview")}
                  style={{
                    width: size.width * zoom,
                    height: size.height * zoom,
                    maxWidth: "none",
                  }}
                />
              </div>
              {tab === "png" ? (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="grid gap-1 text-sm">
                    {t("width")}
                    <Input
                      type="number"
                      min={1}
                      max={8192}
                      value={size.width}
                      onChange={(event) =>
                        setSize({ ...size, width: Number(event.target.value) })
                      }
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    {t("height")}
                    <Input
                      type="number"
                      min={1}
                      max={8192}
                      value={size.height}
                      onChange={(event) =>
                        setSize({ ...size, height: Number(event.target.value) })
                      }
                    />
                  </label>
                  <ActionButton
                    disabled={busy}
                    onClick={async () => {
                      const signal = getSignal();
                      setBusy(true);
                      setError("");
                      try {
                        const png = await rasterize(
                          new Blob([source], { type: "image/svg+xml" }),
                          "png",
                          size.width,
                          size.height,
                          undefined,
                          signal,
                        );
                        if (!signal.aborted) download(png, "image.png");
                      } catch (error) {
                        if (!signal.aborted) {
                          setError(String(error));
                          notifyDownloadFailure();
                        }
                      } finally {
                        if (!signal.aborted) setBusy(false);
                      }
                    }}
                  >
                    {t("downloadPng")}
                  </ActionButton>
                </div>
              ) : null}
            </div>
          ) : source ? (
            <CodeBlock code={code} language={tab === "uri" ? "text" : "jsx"} />
          ) : (
            <p className="rounded-lg border p-8 text-muted-foreground">
              {t("empty")}
            </p>
          )}
        </div>
      </div>
      {error || (result && "error" in result) ? (
        <p role="alert" className="break-words text-destructive">
          {error || (result && "error" in result ? result.error : "")}
        </p>
      ) : null}
      <div className="flex gap-2">
        <ActionButton
          disabled={!source}
          onClick={() =>
            download(
              new Blob([source], { type: "image/svg+xml" }),
              "image.svg",
            )
          }
        >
          {t("downloadSvg")}
        </ActionButton>
        <ActionButton
          variant="outline"
          disabled={!source}
          onClick={() =>
            download(
              new Blob([code], { type: "text/plain" }),
              tab === "react" || tab === "native"
                ? "SvgIcon.jsx"
                : "svg-output.txt",
            )
          }
        >
          {t("downloadOutput")}
        </ActionButton>
      </div>
      <p className="text-sm text-muted-foreground">{t("privacy")}</p>
    </section>
  );
}
