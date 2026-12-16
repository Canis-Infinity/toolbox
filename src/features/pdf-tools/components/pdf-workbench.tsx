"use client";
import { ActionButton } from "@/components/ui/action-button";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Trash2,
  Scissors,
  Grid2X2,
  List,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToolFileUpload } from "@/components/tool-file-upload";
import { FileProcessingNotice } from "@/features/file-tools/components/file-processing-notice";
import { FileHelp } from "@/features/file-tools/components/file-help";
import { FileResult } from "@/features/file-tools/components/file-result";
import { useUsage } from "@/lib/usage";
import { usePdfWorkbench } from "../hooks/use-pdf-workbench";
import { moveItem } from "../lib/page-model";
import { PasswordDialog } from "./password-dialog";
import { SortablePdfGrid, SortablePdfCard } from "./sortable-pdf-grid";
import { PdfThumbnail } from "./pdf-thumbnail";

export function PdfWorkbench({ slug }: { slug: string }) {
  const t = useTranslations("files"),
    names = useTranslations("toolName"),
    descriptions = useTranslations("toolDescription");
  const model = usePdfWorkbench(slug.replace("pdf-", ""));
  const [view, setView] = useState("pages");
  const [list, setList] = useState(false);
  const [interval, setInterval] = useState("1");
  const { recordUsage } = useUsage();
  const selected = model.pages.filter((page) => page.selected);
  const fileView = view === "files" && model.action === "merge";
  const cards = fileView
    ? model.files.flatMap((file) => {
        const first = model.pages.find((page) => page.fileId === file.id);
        return first ? [first] : [];
      })
    : model.pages;
  const move = (from: number, to: number) =>
    fileView
      ? model.moveFile(from, to)
      : model.updatePages(moveItem(model.pages, from, to));
  const rotate = (id: string) =>
    model.updatePages(
      model.pages.map((page) =>
        (fileView ? page.fileId === id : page.id === id)
          ? { ...page, rotation: (page.rotation + 90) % 360 }
          : page
      )
    );
  const remove = (id: string) =>
    fileView
      ? void model.selectFiles(
          model.files.filter((file) => file.id !== id).map((file) => file.file)
        )
      : model.updatePages(model.pages.filter((page) => page.id !== id));
  return (
    <section className="grid min-w-0 gap-6">
      <header className="border-b pb-5">
        <h1 className="text-3xl font-semibold">{names(slug)}</h1>
        <p className="mt-1 text-muted-foreground">{descriptions(slug)}</p>
      </header>
      <FileProcessingNotice kind={"pdf"} />
      <ToolFileUpload
        value={model.files.map((entry) => entry.file)}
        onChange={(files) => void model.selectFiles(files)}
        onError={model.setError}
        accept=".pdf"
        maxSize={30 * 1024 * 1024}
        maxFiles={model.action === "merge" ? 20 : 1}
        disabled={model.busy}
        hideList
      />
      {model.files.length ? (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
            {model.action === "merge" ? (
              <Tabs
                value={view}
                onValueChange={(value) =>
                  typeof value === "string" && setView(value)
                }
              >
                <TabsList aria-label={t("pdfView")}>
                  <TabsTrigger value="files">{t("fileView")}</TabsTrigger>
                  <TabsTrigger value="pages">{t("pageView")}</TabsTrigger>
                </TabsList>
              </Tabs>
            ) : null}
            {!fileView ? (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  disabled={model.busy}
                  checked={
                    model.pages.length > 0 &&
                    selected.length === model.pages.length
                  }
                  onCheckedChange={(checked) =>
                    model.updatePages(
                      model.pages.map((page) => ({
                        ...page,
                        selected: checked === true,
                      }))
                    )
                  }
                />
                {t("selectAll")}
              </label>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              disabled={model.busy || !selected.length}
              onClick={() =>
                model.updatePages(
                  model.pages.map((page) =>
                    page.selected
                      ? { ...page, rotation: (page.rotation + 90) % 360 }
                      : page
                  )
                )
              }
            >
              <RotateCw />
              {t("rotateSelected")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={model.busy || !selected.length}
              onClick={() =>
                model.updatePages(model.pages.filter((page) => !page.selected))
              }
            >
              <Trash2 />
              {t("deleteSelected")}
            </Button>
            <div className="ml-auto flex gap-2">
              <Button
                variant={list ? "outline" : "secondary"}
                size="icon-sm"
                aria-label={t("gridView")}
                onClick={() => setList(false)}
              >
                <Grid2X2 />
              </Button>
              <Button
                variant={list ? "secondary" : "outline"}
                size="icon-sm"
                aria-label={t("listView")}
                onClick={() => setList(true)}
              >
                <List />
              </Button>
            </div>
          </div>
          {model.action === "split" ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label htmlFor="pdf-interval">{t("splitEvery")}</label>
              <Input
                id="pdf-interval"
                className="w-24"
                type="number"
                min={1}
                max={1000}
                value={interval}
                disabled={model.busy}
                onChange={(event) => setInterval(event.target.value)}
              />
              <Button
                variant="outline"
                disabled={
                  model.busy ||
                  !Number.isInteger(Number(interval)) ||
                  Number(interval) < 1
                }
                onClick={() =>
                  model.updatePages(
                    model.pages.map((page, index) => ({
                      ...page,
                      splitAfter: (index + 1) % Number(interval) === 0,
                    }))
                  )
                }
              >
                {t("applySplit")}
              </Button>
              <p className="text-muted-foreground">{t("splitVisualHelp")}</p>
            </div>
          ) : null}
          <p className="text-sm text-muted-foreground">{t("organizeHelp")}</p>
          <SortablePdfGrid
            ids={cards.map((page) => (fileView ? page.fileId : page.id))}
            list={list}
            disabled={model.busy}
            onMove={move}
          >
            {cards.map((page, index) => {
              const file = model.files.find((file) => file.id === page.fileId)!;
              const id = fileView ? file.id : page.id;
              return (
                <SortablePdfCard
                  key={id}
                  id={id}
                  index={index}
                  list={list}
                  disabled={model.busy}
                  selected={page.selected}
                >
                  <PdfThumbnail
                    document={file.document}
                    pageNumber={page.page}
                    rotation={page.rotation}
                  />
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="min-w-0 flex-1 truncate text-sm font-medium"
                        title={file.file.name}
                      >
                        {file.file.name}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {fileView
                        ? t("pageCount", {
                            count: model.pages.filter(
                              (item) => item.fileId === file.id
                            ).length,
                          })
                        : t("page", { page: page.page })}
                    </p>
                    {!fileView ? (
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          disabled={model.busy}
                          checked={page.selected}
                          onCheckedChange={(checked) =>
                            model.updatePages(
                              model.pages.map((item) =>
                                item.id === page.id
                                  ? { ...item, selected: checked === true }
                                  : item
                              )
                            )
                          }
                        />
                        {t("selectPage", { page: page.page })}
                      </label>
                    ) : null}
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="icon-sm"
                        variant="outline"
                        disabled={model.busy || index === 0}
                        aria-label={`${t("up")} ${index + 1}`}
                        onClick={() => move(index, index - 1)}
                      >
                        <ArrowLeft />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="outline"
                        disabled={model.busy || index === cards.length - 1}
                        aria-label={`${t("down")} ${index + 1}`}
                        onClick={() => move(index, index + 1)}
                      >
                        <ArrowRight />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="outline"
                        disabled={model.busy}
                        aria-label={`${t("rotate")} ${index + 1}`}
                        onClick={() => rotate(id)}
                      >
                        <RotateCw />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="outline"
                        disabled={model.busy}
                        aria-label={`${t("remove")} ${index + 1}`}
                        onClick={() => remove(id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    {model.action === "split" && index < cards.length - 1 ? (
                      <Button
                        size="sm"
                        variant={page.splitAfter ? "default" : "outline"}
                        disabled={model.busy}
                        aria-pressed={page.splitAfter}
                        onClick={() =>
                          model.updatePages(
                            model.pages.map((item) =>
                              item.id === page.id
                                ? { ...item, splitAfter: !item.splitAfter }
                                : item
                            )
                          )
                        }
                      >
                        <Scissors />
                        {t("splitAfter", { page: index + 1 })}
                      </Button>
                    ) : null}
                  </div>
                </SortablePdfCard>
              );
            })}
          </SortablePdfGrid>
        </>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <ActionButton busy={model.busy}
          disabled={
            model.busy ||
            !model.pages.length ||
            (model.action === "extract" && !selected.length)
          }
          onClick={async () => {
            if (await model.run()) void recordUsage(slug);
          }}
        >
          {model.busy ? t("processing") : t("finish")}
        </ActionButton>
        <Button
          variant="outline"
          disabled={!model.busy && !model.files.length}
          onClick={model.clear}
        >
          {t("clear")}
        </Button>
        {model.busy ? (
          <Button variant="outline" onClick={model.cancel}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
      {model.busy ? (
        <p role="status" className="text-sm">
          {model.loading ? t("readingPdf") : t("working")}
        </p>
      ) : null}
      {model.error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive p-4 text-sm"
        >
          {model.error}
        </p>
      ) : null}
      {model.output ? (
        <FileResult blob={model.output.blob} name={model.output.name} />
      ) : null}
      <PasswordDialog
        prompt={model.password.prompt}
        onSubmit={model.password.submit}
        onCancel={model.cancel}
      />
      <FileHelp kind="pdf" />
    </section>
  );
}
