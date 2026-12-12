import { describe, expect, it } from "vitest";
import {
  FileConversionError,
  fileErrorCode,
  isFileErrorCode,
} from "../src/lib/file-errors";
describe("conversion error codes", () => {
  it("preserves recognized API errors", () => {
    expect(fileErrorCode(new FileConversionError("noVideo"))).toBe("noVideo");
    expect(isFileErrorCode("noAudio")).toBe(true);
    expect(isFileErrorCode("private engine output")).toBe(false);
  });
  it.each([
    ["The source has no video stream.", "noVideo"],
    ["The source has no audio stream.", "noAudio"],
    ["Conversion timed out", "timeout"],
    ["Failed to fetch", "network"],
    ["internal details /private/path", "failed"],
  ])("classifies %s safely", (message, code) => {
    expect(fileErrorCode(new Error(message))).toBe(code);
  });
});
