import type { PageSelection } from "@/lib/file-contract";
export type PdfPage = {
  id: string;
  fileId: string;
  page: number;
  rotation: number;
  selected: boolean;
  splitAfter: boolean;
};
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length)
    return items;
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}
export function buildSelection(
  pages: PdfPage[],
  fileIds: string[],
  action: string
): PageSelection[] {
  const chosen =
    action === "extract" ? pages.filter((page) => page.selected) : pages;
  if (!chosen.length) throw new Error("Select at least one page.");
  if (chosen.length > 1000)
    throw new Error("Output is limited to 1,000 pages.");
  return chosen.map((page) => {
    const file = fileIds.indexOf(page.fileId);
    if (file < 0) throw new Error("Source file is unavailable.");
    return {
      file,
      page: page.page,
      rotation: page.rotation,
      splitAfter: page.splitAfter,
    };
  });
}
