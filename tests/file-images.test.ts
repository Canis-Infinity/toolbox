import { describe, expect, it } from "vitest";
import {
  encodeBmp,
  encodeIco,
} from "../src/features/file-tools/image-encoding";
import {
  buildSelection,
  moveItem,
  type PdfPage,
} from "../src/features/pdf-tools/lib/page-model";
describe("image binary formats", () => {
  it("writes ICO frame sizes and offsets including a 256 px frame", () => {
    const bytes = encodeIco([
      { size: 16, png: new Uint8Array([1, 2]) },
      { size: 256, png: new Uint8Array([3, 4, 5]) },
    ]);
    const view = new DataView(bytes.buffer);
    expect(view.getUint16(2, true)).toBe(1);
    expect(view.getUint16(4, true)).toBe(2);
    expect(bytes[22]).toBe(0);
    expect(view.getUint32(18, true)).toBe(38);
    expect(view.getUint32(34, true)).toBe(40);
    expect([...bytes.slice(38)]).toEqual([1, 2, 3, 4, 5]);
    expect(() => encodeIco([{ size: 257, png: new Uint8Array() }])).toThrow();
  });
  it("writes padded bottom-up BGR bitmap rows and flattens alpha", () => {
    const bytes = encodeBmp(
      1,
      2,
      new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]),
    );
    expect([...bytes.slice(0, 2)]).toEqual([66, 77]);
    expect(new DataView(bytes.buffer).getUint32(2, true)).toBe(62);
    expect([...bytes.slice(54)]).toEqual([255, 255, 255, 0, 0, 0, 255, 0]);
    expect(() => encodeBmp(2, 2, new Uint8ClampedArray(4))).toThrow();
  });
});
describe("PDF page selection", () => {
  const pages: PdfPage[] = [1, 2, 3].map((page) => ({
    id: `a:${page}`,
    fileId: "a",
    page,
    rotation: page === 2 ? 90 : 0,
    selected: page === 2,
    splitAfter: page === 2,
  }));
  it("keeps page identity and transforms when moving or extracting", () => {
    const ordered = moveItem(pages, 1, 0);
    expect(
      buildSelection(ordered, ["a"], "merge").map((page) => page.page),
    ).toEqual([2, 1, 3]);
    expect(buildSelection(ordered, ["a"], "extract")).toEqual([
      { file: 0, page: 2, rotation: 90, splitAfter: true },
    ]);
    expect(pages.map((page) => page.page)).toEqual([1, 2, 3]);
  });
  it("rejects empty selections and missing source files", () => {
    expect(() => buildSelection([], ["a"], "merge")).toThrow();
    expect(() => buildSelection(pages, ["b"], "merge")).toThrow();
    expect(moveItem(pages, -1, 0)).toBe(pages);
  });
});
