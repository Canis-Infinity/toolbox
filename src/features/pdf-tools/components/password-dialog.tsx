"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
export function PasswordDialog({
  prompt,
  onSubmit,
  onCancel,
}: {
  prompt: { filename: string; incorrect: boolean } | null;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("files");
  const [value, setValue] = useState("");
  return (
    <Dialog
      open={Boolean(prompt)}
      onOpenChange={(open) => {
        if (!open) {
          setValue("");
          onCancel();
        }
      }}
    >
      <DialogContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(value);
            setValue("");
          }}
          className="grid gap-4"
        >
          <DialogHeader>
            <DialogTitle>{t("passwordTitle")}</DialogTitle>
            <DialogDescription>
              {t("passwordDescription", { name: prompt?.filename || "" })}
            </DialogDescription>
          </DialogHeader>
          {prompt?.incorrect ? (
            <p role="alert" className="text-sm text-destructive">
              {t("passwordIncorrect")}
            </p>
          ) : null}
          <Input
            aria-label={t("password")}
            autoFocus
            type="password"
            autoComplete="off"
            maxLength={1024}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setValue("");
                onCancel();
              }}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!value}>
              {t("unlock")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
