"use client";

import type { ReactNode } from "react";
import { UploadCloud, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "./ui/button";
import {
  FileUpload,
  FileUploadDropzone,
  FileUploadTrigger,
  FileUploadList,
  FileUploadItem,
  FileUploadItemPreview,
  FileUploadItemMetadata,
  FileUploadItemDelete,
} from "./ui/file-upload";

export function ToolFileUpload({
  value,
  onChange,
  onError,
  accept,
  maxSize,
  maxFiles = 1,
  disabled,
  renderDetails,
  hideList = false,
}: {
  value: File[];
  onChange: (files: File[]) => void;
  onError: (message: string) => void;
  accept: string;
  maxSize: number;
  maxFiles?: number;
  disabled?: boolean;
  renderDetails?: (file: File, index: number) => ReactNode;
  hideList?: boolean;
}) {
  const t = useTranslations("files");
  return (
    <FileUpload
      value={value}
      onValueChange={onChange}
      accept={accept}
      maxSize={maxSize}
      maxFiles={maxFiles}
      multiple={maxFiles > 1}
      disabled={disabled}
      label={t("chooseFiles")}
      onFileValidate={(file) => (file.size === 0 ? t("emptyFile") : undefined)}
      onFileReject={(file, message) =>
        onError(
          `${file.name}: ${
            message === "File too large"
              ? t("uploadLimit")
              : message === "File type not accepted"
                ? t("unsupportedType")
                : message.startsWith("Maximum")
                  ? t("maxFiles", { count: maxFiles })
                  : message
          }`,
        )
      }
    >
      <FileUploadDropzone
        className={
          hideList && value.length
            ? "min-h-20 flex-row flex-wrap justify-center gap-3 px-4 py-3"
            : "min-h-44 gap-3 px-4 py-6"
        }
      >
        <span className="flex size-11 items-center justify-center rounded-full border bg-background">
          <UploadCloud className="size-5 text-muted-foreground" />
        </span>
        <div className="grid gap-1 text-center">
          <p className="text-sm font-medium">{t("dropFiles")}</p>
          <p className="text-xs text-muted-foreground">
            {t("uploadHint", {
              count: maxFiles,
              size: Math.round(maxSize / 1024 / 1024),
            })}
          </p>
        </div>
        <FileUploadTrigger render={<Button variant="outline" size="sm" />}>
          {t("browseFiles")}
        </FileUploadTrigger>
      </FileUploadDropzone>
      {!hideList ? (
        <FileUploadList>
          {value.map((file, index) => (
            <FileUploadItem
              key={`${file.name}-${file.lastModified}-${index}`}
              value={file}
              className="flex-wrap"
            >
              <FileUploadItemPreview />
              <FileUploadItemMetadata className="min-w-0" />
              <FileUploadItemDelete
                disabled={disabled}
                render={<Button variant="ghost" size="icon-sm" />}
                aria-label={`${t("remove")} ${file.name}`}
              >
                <X className="size-4" />
              </FileUploadItemDelete>
              {renderDetails ? (
                <div className="flex w-full flex-wrap items-center justify-end gap-2 border-t pt-3">
                  {renderDetails(file, index)}
                </div>
              ) : null}
            </FileUploadItem>
          ))}
        </FileUploadList>
      ) : null}
    </FileUpload>
  );
}
