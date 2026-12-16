import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadBlob } from "@/lib/browser-files";

describe("browser downloads", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([true, false])(
    "releases the object URL when the click succeeds or fails (failure: %s)",
    (failed) => {
      vi.useFakeTimers();
      const revokeObjectURL = vi.fn();
      const createObjectURL = vi.fn(() => "blob:download");
      vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
      const blob = new Blob(["content"]);
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(function (this: HTMLAnchorElement) {
          expect(this.download).toBe("sample.txt");
          expect(this.href).toBe("blob:download");
          if (failed) throw new Error("Download unavailable");
        });
      const start = () => downloadBlob(blob, "sample.txt");
      if (failed) expect(start).toThrow("Download unavailable");
      else start();
      expect(createObjectURL).toHaveBeenCalledWith(blob);
      expect(click).toHaveBeenCalledOnce();
      expect(revokeObjectURL).not.toHaveBeenCalled();
      vi.runAllTimers();
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:download");
    },
  );
});
