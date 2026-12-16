"use client";
import { useActionScope } from "@/components/ui/action-scope";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdf } from "../services/pdf-preview";
import { usePasswordPrompt } from "./use-password-prompt";
import { buildSelection, moveItem, type PdfPage } from "../lib/page-model";
import { requestConversion } from "@/features/file-tools/services/conversion";
export type PdfFile = {
  id: string;
  file: File;
  document: PDFDocumentProxy;
  password: string;
};
export function usePdfWorkbench(action: string) {
  const [files, setFiles] = useState<PdfFile[]>([]);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<{ blob: Blob; name: string } | null>(
    null
  );
  const controller = useRef<AbortController | null>(null);
  const documents = useRef(new Set<PDFDocumentProxy>());
  const password = usePasswordPrompt();
  useEffect(() => {
    const docs = documents.current;
    return () => {
      controller.current?.abort();
      docs.forEach((doc) => {
        void doc.loadingTask.destroy();
      });
    };
  }, []);
  const selectFiles = async (selected: File[]) => {
    if (busy || loading) return;
    setError("");
    setOutput(null);
    if (selected.reduce((sum, file) => sum + file.size, 0) > 30 * 1024 * 1024) {
      setError("PDF uploads are limited to 30 MB in total.");
      return;
    }
    const retained = files.filter((entry) => selected.includes(entry.file));
    files
      .filter((entry) => !selected.includes(entry.file))
      .forEach((entry) => {
        documents.current.delete(entry.document);
        void entry.document.loadingTask.destroy();
      });
    const retainedIds = new Set(retained.map((entry) => entry.id));
    const nextPages = pages.filter((page) => retainedIds.has(page.fileId));
    setFiles(retained);
    setPages(nextPages);
    const abort = new AbortController();
    controller.current = abort;
    setLoading(true);
    try {
      for (const file of selected.filter(
        (item) => !retained.some((entry) => entry.file === item)
      )) {
        const loaded = await openPdf(file, password.askPassword, abort.signal);
        if (abort.signal.aborted) {
          await loaded.document.loadingTask.destroy();
          break;
        }
        if (nextPages.length + loaded.document.numPages > 1000) {
          await loaded.document.loadingTask.destroy();
          throw new Error(
            "The workspace is limited to 1,000 pages. Process fewer files at a time."
          );
        }
        documents.current.add(loaded.document);
        const entry = { ...loaded, file, id: crypto.randomUUID() };
        retained.push(entry);
        for (let page = 1; page <= entry.document.numPages; page++)
          nextPages.push({
            id: `${entry.id}:${page}`,
            fileId: entry.id,
            page,
            rotation: 0,
            selected: false,
            splitAfter: false,
          });
        setFiles([...retained]);
        setPages([...nextPages]);
      }
    } catch (error) {
      if (!abort.signal.aborted)
        setError(
          error instanceof Error ? error.message : "Unable to read PDF."
        );
    } finally {
      if (controller.current === abort) {
        setLoading(false);
        controller.current = null;
      }
    }
  };
  const updatePages = (next: PdfPage[]) => {
    setPages(next);
    setOutput(null);
  };
  const moveFile = (from: number, to: number) => {
    const next = moveItem(files, from, to);
    setFiles(next);
    updatePages(
      next.flatMap((file) => pages.filter((page) => page.fileId === file.id))
    );
  };
  const run = async () => {
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError("");
    setOutput(null);
    try {
      const selection = buildSelection(
        pages,
        files.map((file) => file.id),
        action
      );
      const result = await requestConversion(
        files.map((file) => file.file),
        {
          kind: "pdf",
          action: action === "split" ? "organize-split" : "organize",
          selection,
          passwords: files.map((file) => file.password),
        },
        abort.signal
      );
      if (!abort.signal.aborted) {
        setOutput(result);
        return true;
      }
    } catch (error) {
      if (!abort.signal.aborted)
        setError(error instanceof Error ? error.message : "Conversion failed.");
    } finally {
      if (controller.current === abort) {
        setBusy(false);
        controller.current = null;
      }
    }
    return false;
  };
  const { cancel: cancelActions } = useActionScope();
  const cancel = () => {
    cancelActions();
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setLoading(false);
    password.cancel();
  };
  const clear = () => {
    cancel();
    documents.current.forEach((doc) => {
      void doc.loadingTask.destroy();
    });
    documents.current.clear();
    setFiles([]);
    setPages([]);
    setOutput(null);
    setError("");
  };
  return {
    files,
    pages,
    action,
    busy: busy || loading,
    loading,
    error,
    setError,
    output,
    password,
    selectFiles,
    updatePages,
    moveFile,
    run,
    cancel,
    clear,
  };
}
