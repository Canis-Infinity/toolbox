"use client";

import { useActionScope } from "@/components/ui/action-scope";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toast";
import { fileErrorCode } from "@/lib/file-errors";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Slider } from "./ui/slider";
import { ToolFileUpload } from "./tool-file-upload";
import { rasterize } from "@/lib/browser-files";
import {
  documentOutputs,
  DOCUMENT_GROUPS,
  extension,
  VIDEO_INPUTS,
  VIDEO_OUTPUTS,
} from "@/lib/file-formats";
import { prepareSvg } from "@/lib/tools/svg";
import type { ToolDefinition } from "@/lib/tools/types";
import { useUsage } from "@/lib/usage";
import {
  IMAGE_OUTPUTS,
  isImageOutput,
} from "@/features/file-tools/image-encoding";
import { FormatSelect } from "@/features/file-tools/components/format-select";
import { FileProcessingNotice } from "@/features/file-tools/components/file-processing-notice";
import { FileResult } from "@/features/file-tools/components/file-result";
import { FileHelp } from "@/features/file-tools/components/file-help";
import { requestConversion } from "@/features/file-tools/services/conversion";
import { openPdf } from "@/features/pdf-tools/services/pdf-preview";
import { usePasswordPrompt } from "@/features/pdf-tools/hooks/use-password-prompt";
import { PasswordDialog } from "@/features/pdf-tools/components/password-dialog";

export function FileWorkbench({ tool }: { tool: ToolDefinition }) {
  const t = useTranslations("files"),
    names = useTranslations("toolName"),
    descriptions = useTranslations("toolDescription");
  const kind = tool.slug.split("-")[0];
  const [files, setFiles] = useState<File[]>([]);
  const [target, setTarget] = useState(kind === "image" ? "png" : "mp4");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    url: string;
  } | null>(null);
  const [quality, setQuality] = useState(90);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const controller = useRef<AbortController | null>(null);
  const password = usePasswordPrompt();
  const { recordUsage } = useUsage();
  const formats: readonly string[] =
    kind === "image"
      ? IMAGE_OUTPUTS
      : kind === "video"
      ? VIDEO_OUTPUTS
      : files[0]
      ? documentOutputs(files[0].name)
      : [];
  const selectedTarget = formats.includes(target) ? target : formats[0] || "";
  const accept =
    kind === "image"
      ? ".png,.jpg,.jpeg,.webp,.avif,.gif,.bmp,.svg,.ico"
      : kind === "video"
      ? VIDEO_INPUTS.map((ext) => `.${ext}`).join(",")
      : DOCUMENT_GROUPS.flatMap((group) => group.inputs)
          .map((ext) => `.${ext}`)
          .join(",");
  useEffect(
    () => () => {
      if (output) URL.revokeObjectURL(output.url);
    },
    [output]
  );
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    []
  );
  const resetResult = () => {
    setOutput(null);
    setError("");
  };
  const { cancel: cancelActions } = useActionScope();
  const cancel = () => {
    cancelActions();
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    password.cancel();
  };
  const run = async () => {
    setBusy(true);
    resetResult();
    const abort = new AbortController();
    controller.current = abort;
    try {
      let blob: Blob, name: string;
      if (kind === "image") {
        const file = files[0];
        if (file.size > 30 * 1024 * 1024) throw new Error(t("imageLimit"));
        if (!isImageOutput(selectedTarget))
          throw new Error(t("unsupportedType"));
        const source =
          extension(file.name) === "svg"
            ? new Blob([prepareSvg(await file.text()).source], {
                type: "image/svg+xml",
              })
            : file;
        blob = await rasterize(
          source,
          selectedTarget,
          width ? Number(width) : undefined,
          height ? Number(height) : undefined,
          quality / 100,
          abort.signal
        );
        name = `${file.name.replace(/\.[^.]+$/, "")}.${
          selectedTarget === "jpeg" ? "jpg" : selectedTarget
        }`;
      } else {
        const total = files.reduce((sum, file) => sum + file.size, 0);
        if (total > (kind === "video" ? 100 : 30) * 1024 * 1024)
          throw new Error(t("uploadLimit"));
        let suppliedPassword = "";
        if (extension(files[0].name) === "pdf") {
          const loaded = await openPdf(
            files[0],
            password.askPassword,
            abort.signal
          );
          suppliedPassword = loaded.password;
          await loaded.document.loadingTask.destroy();
        }
        abort.signal.throwIfAborted();
        ({ blob, name } = await requestConversion(
          files,
          { kind, target: selectedTarget, passwords: [suppliedPassword] },
          abort.signal
        ));
      }
      if (!abort.signal.aborted) {
        setOutput({ blob, name, url: URL.createObjectURL(blob) });
        void recordUsage(tool.slug);
      }
    } catch (error) {
      if (!abort.signal.aborted)
        toast.add({
          type: "error",
          title: t("failed"),
          description: t(`errors.${fileErrorCode(error)}`),
        });
    } finally {
      if (controller.current === abort) {
        setBusy(false);
        controller.current = null;
      }
    }
  };
  return (
    <section className="grid w-full min-w-0 gap-6">
      <header className="border-b pb-5">
        <h1 className="text-3xl font-semibold">{names(tool.slug)}</h1>
        <p className="mt-1 text-muted-foreground">{descriptions(tool.slug)}</p>
      </header>
      <FileProcessingNotice kind={kind} />
      <div className="grid min-w-0 overflow-hidden rounded-xl border lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 content-start gap-5 p-5 sm:p-6">
          <h2 className="text-sm font-semibold">{t("sourceFiles")}</h2>
          <ToolFileUpload
            value={files}
            accept={accept}
            maxSize={(kind === "video" ? 100 : 30) * 1024 * 1024}
            disabled={busy}
            onError={setError}
            onChange={(selected) => {
              setFiles(selected);
              resetResult();
            }}
          />
          {error ? (
            <p
              role="alert"
              className="break-words rounded-lg border border-destructive p-4"
            >
              {error}
            </p>
          ) : null}
          {output ? (
            <div className="grid min-w-0 gap-3 border-t pt-5">
              <h2 className="text-sm font-semibold">{t("resultFiles")}</h2>

              <FileResult
                blob={output.blob}
                name={output.name}
                previewUrl={kind === "image" ? output.url : undefined}
              />
            </div>
          ) : null}
        </div>
        <div className="grid min-w-0 content-start gap-6 border-t bg-muted/20 p-5 sm:p-6 lg:border-l lg:border-t-0">
          <h2 className="text-sm font-semibold">{t("conversionSettings")}</h2>
          <FormatSelect
            label={t("outputFormat")}
            value={selectedTarget}
            options={formats.map((format) => ({
              value: format,
              label: format.toUpperCase(),
            }))}
            disabled={busy || !formats.length}
            placeholder={t("chooseSource")}
            onChange={(value) => {
              setTarget(value);
              setOutput(null);
            }}
          />
          {kind === "image" ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6">
              <label className="grid gap-2 text-sm">
                {t("width")}
                <Input
                  disabled={busy}
                  type="number"
                  min={1}
                  max={8192}
                  placeholder={t("original")}
                  value={width}
                  onChange={(event) => {
                    setWidth(event.target.value);
                    setOutput(null);
                  }}
                />
              </label>
              <label className="grid gap-2 text-sm">
                {t("height")}
                <Input
                  disabled={busy}
                  type="number"
                  min={1}
                  max={8192}
                  placeholder={t("original")}
                  value={height}
                  onChange={(event) => {
                    setHeight(event.target.value);
                    setOutput(null);
                  }}
                />
              </label>
              <div className="col-span-2 grid gap-3 text-sm">
                <span>
                  {t("quality")} {quality}%
                </span>
                <Slider
                  aria-label={t("quality")}
                  disabled={busy || !["jpeg", "webp"].includes(selectedTarget)}
                  min={1}
                  max={100}
                  value={[quality]}
                  onValueChange={(value) => {
                    setQuality(typeof value === "number" ? value : value[0]);
                    setOutput(null);
                  }}
                />
              </div>
            </div>
          ) : null}
          <div className="grid gap-2 border-t pt-5">
            <ActionButton
              disabled={busy || !files.length || !selectedTarget}
              className="h-10 w-full"
              onClick={run}
            >
              {busy ? t("processing") : t("convert")}
            </ActionButton>
            {busy ? (
              <Button variant="outline" onClick={cancel}>
                {t("cancel")}
              </Button>
            ) : null}
            <Button
              variant="outline"
              disabled={!files.length && !busy}
              onClick={() => {
                cancel();
                setFiles([]);
                resetResult();
              }}
            >
              {t("clear")}
            </Button>
          </div>
          {busy ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("working")}
            </p>
          ) : null}
        </div>
      </div>
      <PasswordDialog
        prompt={password.prompt}
        onSubmit={password.submit}
        onCancel={cancel}
      />
      <FileHelp kind={kind} />
    </section>
  );
}
