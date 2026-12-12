export const DOCUMENT_GROUPS = [
  {
    inputs: ["doc", "docx", "odt", "rtf", "txt", "html", "htm", "md"],
    outputs: ["pdf", "docx", "odt", "rtf", "txt", "html", "epub"],
  },
  {
    inputs: ["xls", "xlsx", "ods", "csv", "tsv"],
    outputs: ["pdf", "xlsx", "ods", "csv"],
  },
  { inputs: ["ppt", "pptx", "odp"], outputs: ["pdf", "pptx", "odp"] },
  { inputs: ["pdf"], outputs: ["txt"] },
] as const;
export const VIDEO_INPUTS = [
  "mp4",
  "m4v",
  "mov",
  "webm",
  "mkv",
  "avi",
  "mpg",
  "mpeg",
  "wmv",
  "flv",
  "gif",
  "mp3",
  "wav",
  "m4a",
  "aac",
  "ogg",
  "flac",
];
export const VIDEO_OUTPUTS = [
  "mp4",
  "webm",
  "mov",
  "mkv",
  "avi",
  "gif",
  "mp3",
  "wav",
  "ogg",
  "flac",
  "aac",
];
export const extension = (name: string) =>
  name.split(".").pop()?.toLowerCase() || "";
export function documentOutputs(name: string): readonly string[] {
  const ext = extension(name);
  return (
    DOCUMENT_GROUPS.find((group) =>
      (group.inputs as readonly string[]).includes(ext),
    )?.outputs.filter((value) => value !== ext) || []
  );
}
export type PdfAction =
  "inspect" | "merge" | "split" | "reorder" | "decrypt" | "text";
