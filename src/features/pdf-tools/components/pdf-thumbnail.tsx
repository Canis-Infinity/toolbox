"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useTranslations } from "next-intl";
export function PdfThumbnail({
  document,
  pageNumber,
  rotation,
}: {
  document: PDFDocumentProxy;
  pageNumber: number;
  rotation: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(false);
  const t = useTranslations("files");
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    let stopped = false;
    let render:
      | ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]>
      | undefined;
    void document
      .getPage(pageNumber)
      .then(async (page) => {
        if (stopped || !ref.current) return;
        const base = page.getViewport({
          scale: 1,
          rotation: (page.rotate + rotation) % 360,
        });
        const viewport = page.getViewport({
          scale: 280 / Math.max(base.width, base.height),
          rotation: (page.rotate + rotation) % 360,
        });
        const canvas = ref.current;
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        render = page.render({ canvas, viewport });
        await render.promise;
      })
      .catch(() => {
        if (!stopped) setError(true);
      });
    return () => {
      stopped = true;
      render?.cancel();
    };
  }, [document, pageNumber, rotation, visible]);
  return (
    <div className="flex h-56 items-center justify-center overflow-hidden rounded border bg-muted/30 p-3">
      <canvas
        ref={ref}
        aria-label={t("page", { page: pageNumber })}
        className="max-h-full max-w-full bg-white shadow-sm"
      />
      {error ? <span className="text-xs">{t("previewFailed")}</span> : null}
    </div>
  );
}
