import { expect, test } from "vitest";
import { validateMedia } from "../src/lib/server/file-conversion";
const sample = (width: number, height: number) =>
  JSON.stringify({
    format: { format_name: "mov,mp4" },
    streams: [{ codec_type: "video", width, height }],
  });
test("accept valid container aliases and reject mismatched inputs", () => {
  expect(() => validateMedia(sample(1920, 1080), "mov")).not.toThrow();
  expect(() => validateMedia(sample(1920, 1080), "wav")).toThrow();
});
test("reject invalid video dimensions and excessive pixel counts", () => {
  for (const pair of [
    [9000, 60],
    [0, 0],
    [8000, 5000],
  ])
    expect(() => validateMedia(sample(pair[0], pair[1]), "mov")).toThrow();
});
