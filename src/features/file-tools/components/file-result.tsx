"use client";
import { ActionButton } from "@/components/ui/action-button";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Check, Download, FileText, Eye } from "lucide-react";
import {
  Attachment,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentAction,
  AttachmentActions,
  AttachmentTrigger,
} from "@/components/ui/attachment";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useDownload } from "@/hooks/use-download";
export function FileResult({
  blob,
  name,
  previewUrl,
}: {
  blob: Blob;
  name: string;
  previewUrl?: string;
}) {
  const { download } = useDownload();
  const t = useTranslations("files");
  const size =
    blob.size >= 1024 * 1024
      ? `${(blob.size / 1024 / 1024).toFixed(1)} MB`
      : `${(blob.size / 1024).toFixed(1)} KB`;
  return (
    <Dialog>
      <Attachment
        state="done"
        className="w-full flex-nowrap rounded-lg border-border bg-background p-3!"
        aria-label={t("completed")}
      >
        <AttachmentMedia
          className="w-12 rounded-md"
          variant={previewUrl ? "image" : "icon"}
        >
          {previewUrl ? (
            <Image unoptimized src={previewUrl} alt="" width={40} height={40} />
          ) : (
            <FileText />
          )}
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle title={name}>{name}</AttachmentTitle>
          <AttachmentDescription className="flex items-center gap-1">
            <Check className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
            {t("completed")} · {size}
          </AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions className="gap-2 pl-2">
          {previewUrl ? (
            <DialogTrigger
              render={
                <AttachmentAction
                  size="icon-sm"
                  variant="outline"
                  className="rounded-lg border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground"
                  aria-label={t("preview")}
                  title={t("preview")}
                />
              }
            >
              <Eye className="size-4" />
            </DialogTrigger>
          ) : null}
          <ActionButton
            data-slot="attachment-action"
            size="icon-sm"
            variant="outline"
            className="rounded-lg border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground"
            aria-label={t("download")}
            title={t("download")}
            onClick={() => download(blob, name)}
          >
            <Download className="size-4" />
          </ActionButton>
        </AttachmentActions>
        {previewUrl ? (
          <DialogTrigger
            render={
              <AttachmentTrigger aria-label={`${t("preview")} ${name}`} />
            }
          />
        ) : null}
      </Attachment>
      {previewUrl ? (
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="break-all">{name}</DialogTitle>
            <DialogDescription>
              {t("preview")} · {size}
            </DialogDescription>
          </DialogHeader>
          <Image
            unoptimized
            src={previewUrl}
            alt={t("preview")}
            width={960}
            height={640}
            className="max-h-[70vh] w-full object-contain"
          />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
