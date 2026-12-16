"use client";

/* eslint-disable @next/next/no-img-element -- Blob/data URLs and opt-in remote previews must bypass image optimization. */

import { ActionButton } from "@/components/ui/action-button";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import type { ToolDefinition } from "@/lib/tools/types";
import type { SharingReport } from "@/lib/sharing";
import { useUsage } from "@/lib/usage";

export function SharingDebugger({ tool }: { tool: ToolDefinition }) {
  const t = useTranslations("sharing"),
    names = useTranslations("toolName"),
    descriptions = useTranslations("toolDescription");
  const locale = useLocale();
  const [url, setUrl] = useState("");
  const [report, setReport] = useState<SharingReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState(true);
  const { recordUsage } = useUsage();
  const run = async () => {
    setLoading(true);
    setReport(null);
    setError("");
    setImages(true);
    try {
      const response = await fetch("/api/sharing-debugger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(20_000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t("failed"));
      setReport(data);
      void recordUsage(tool.slug);
    } catch (error) {
      setError(error instanceof Error ? error.message : t("failed"));
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className="grid gap-6">
      <header className="border-b pb-5">
        <h1 className="text-3xl font-semibold">{names(tool.slug)}</h1>
        <p className="mt-1 text-muted-foreground">{descriptions(tool.slug)}</p>
      </header>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <label htmlFor="sharing-url" className="text-sm font-medium">
          {t("url")}
        </label>
        <div className="flex gap-2">
          <Input
            id="sharing-url"
            value={url}
            disabled={loading}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com"
            maxLength={2048}
          />
          <ActionButton busy={loading} disabled={loading || !url.trim()} type="submit">
            {loading ? t("loading") : report ? t("refetch") : t("debug")}
          </ActionButton>
        </div>
        <p className="text-sm text-muted-foreground">{t("privacy")}</p>
      </form>
      {error ? (
        <p
          role="alert"
          className="break-words rounded-lg border border-destructive p-4"
        >
          {t("failed")} {error}
        </p>
      ) : null}
      {report ? (
        <>
          <section className="rounded-xl border p-4">
            <h2 className="mb-3 text-lg font-semibold">{t("warnings")}</h2>
            {report.status >= 400 ? (
              <p className="text-destructive">HTTP {report.status}</p>
            ) : null}
            {report.missing.length ? (
              <p>
                {t("missing")} {report.missing.join(", ")}
              </p>
            ) : (
              <p>{t("valid")}</p>
            )}
            {report.duplicates.length ? (
              <p className="mt-2">
                {t("duplicates")} {report.duplicates.join(", ")}
              </p>
            ) : null}
            <p className="mt-2 text-sm text-muted-foreground">
              {t("appIdNote")}
            </p>
          </section>
          <section className="rounded-xl border p-4">
            <h2 className="mb-3 text-lg font-semibold">{t("fetchDetails")}</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-[160px_1fr]">
              <dt>{t("time")}</dt>
              <dd>{new Date(report.fetchedAt).toLocaleString(locale)}</dd>
              <dt>{t("status")}</dt>
              <dd>{report.status}</dd>
              <dt>{t("finalUrl")}</dt>
              <dd className="break-all">{report.finalUrl}</dd>
              <dt>{t("canonical")}</dt>
              <dd className="break-all">{report.canonical || "—"}</dd>
              <dt>{t("redirects")}</dt>
              <dd>
                <ol className="grid gap-2">
                  {report.redirects.map((hop, index) => (
                    <li key={index} className="break-all">
                      <span className="mr-3 rounded bg-muted px-2 py-1 font-mono">
                        {hop.status}
                      </span>
                      {hop.url}
                    </li>
                  ))}
                </ol>
              </dd>
            </dl>
          </section>
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold">{t("preview")}</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setImages(!images)}
              >
                {images ? t("hideImages") : t("loadImages")}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">{t("previewNote")}</p>
            <div className="grid gap-4 md:grid-cols-2">
              {[
                { ...report.preview, label: "Open Graph" },
                {
                  ...report.twitter,
                  site: report.preview.site,
                  label: "Twitter / X",
                },
              ].map((preview) => (
                <article
                  key={preview.label}
                  className="min-w-0 overflow-hidden rounded-xl border"
                >
                  <h3 className="border-b p-3 text-sm font-medium">
                    {preview.label}
                  </h3>
                  {images && preview.image ? (
                    <div className="bg-muted">
                      <img
                        src={preview.image}
                        alt={preview.title}
                        referrerPolicy="no-referrer"
                        className="aspect-[1.91/1] w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex aspect-[1.91/1] items-center justify-center bg-muted p-6 text-sm text-muted-foreground">
                      {preview.image ? t("imageReady") : t("noImage")}
                    </div>
                  )}
                  <div className="grid gap-2 p-4">
                    <span className="text-xs uppercase text-muted-foreground">
                      {preview.site}
                    </span>
                    <h3 className="break-words font-semibold">
                      {preview.title || "—"}
                    </h3>
                    <p className="break-words text-sm text-muted-foreground">
                      {preview.description || "—"}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="min-w-0 rounded-xl border p-4">
            <h2 className="mb-3 text-lg font-semibold">{t("tags")}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className="p-2">{t("property")}</th>
                    <th className="p-2">{t("content")}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.tags.map((tag, index) => (
                    <tr key={index} className="border-t">
                      <td className="p-2 align-top font-mono">{tag.name}</td>
                      <td className="max-w-xl break-words p-2">
                        {tag.content}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </section>
  );
}
