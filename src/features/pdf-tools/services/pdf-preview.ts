import type { PDFDocumentProxy } from "pdfjs-dist";
export type PasswordRequest = (
  filename: string,
  incorrect: boolean
) => Promise<string>;
export async function openPdf(
  file: File,
  askPassword: PasswordRequest,
  signal: AbortSignal
): Promise<{ document: PDFDocumentProxy; password: string }> {
  const pdfjs = await import("pdfjs-dist");
  signal.throwIfAborted();
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const task = pdfjs.getDocument({
    data,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    wasmUrl: "/pdfjs/wasm/",
  });
  let password = "";
  const abort = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", abort, { once: true });
  task.onPassword = (update: (password: string) => void, reason: number) => {
    void askPassword(
      file.name,
      reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD
    )
      .then((value) => {
        if (!signal.aborted) {
          password = value;
          update(value);
        }
      })
      .catch(() => task.destroy());
  };
  try {
    const document = await task.promise;
    if (signal.aborted || document.numPages > 1000) {
      await document.loadingTask.destroy();
      throw new Error(
        "PDF exceeds the 1,000-page limit or loading was cancelled."
      );
    }
    return { document, password };
  } catch (error) {
    await task.destroy();
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
