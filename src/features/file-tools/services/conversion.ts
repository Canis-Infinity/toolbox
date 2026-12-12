import {
  FileConversionError,
  fileErrorCode,
  isFileErrorCode,
} from "@/lib/file-errors";
import type { ConversionOptions } from "@/lib/file-contract";
export async function requestConversion(
  files: File[],
  options: ConversionOptions,
  signal: AbortSignal
) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  for (const [key, value] of Object.entries(options))
    form.set(key, Array.isArray(value) ? JSON.stringify(value) : value ?? "");
  const response = await fetch("/api/file-tools", {
    method: "POST",
    body: form,
    signal,
  });
  if (!response.ok) {
    const result: unknown = await response.json();
    const code =
      result &&
      typeof result === "object" &&
      "code" in result &&
      isFileErrorCode(result.code)
        ? result.code
        : result && typeof result === "object" && "error" in result
        ? fileErrorCode(result.error)
        : "failed";
    throw new FileConversionError(code);
  }
  return {
    blob: await response.blob(),
    name:
      /filename="([^"]+)"/.exec(
        response.headers.get("content-disposition") || ""
      )?.[1] || "converted",
  };
}
