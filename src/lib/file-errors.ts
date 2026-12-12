export const fileErrorCodes = [
  "failed",
  "busy",
  "timeout",
  "engineUnavailable",
  "password",
  "unsupported",
  "tooLarge",
  "dimensions",
  "noAudio",
  "noVideo",
  "network",
] as const;
export type FileErrorCode = (typeof fileErrorCodes)[number];
export function isFileErrorCode(value: unknown): value is FileErrorCode {
  return (
    typeof value === "string" && fileErrorCodes.some((code) => code === value)
  );
}
export class FileConversionError extends Error {
  constructor(readonly code: FileErrorCode) {
    super(code);
    this.name = "FileConversionError";
  }
}
export function fileErrorCode(error: unknown): FileErrorCode {
  if (error instanceof FileConversionError) return error.code;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
      ? error
      : "";
  if (/busy/i.test(message)) return "busy";
  if (/timed out/i.test(message)) return "timeout";
  if (
    /engine.*unavailable|dependencies.*unavailable|start conversion engine/i.test(
      message
    )
  )
    return "engineUnavailable";
  if (/password/i.test(message)) return "password";
  if (/no audio stream/i.test(message)) return "noAudio";
  if (/no video stream/i.test(message)) return "noVideo";
  if (/dimension|8192|32.000.000/i.test(message)) return "dimensions";
  if (/limit|exceed|too large|1000 pages/i.test(message)) return "tooLarge";
  if (/^Unsupported|supports text extraction only/i.test(message))
    return "unsupported";
  if (/fetch|network/i.test(message)) return "network";
  return "failed";
}
