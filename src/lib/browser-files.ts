import {
  encodeBmp,
  encodeIco,
  type ImageOutput,
} from "@/features/file-tools/image-encoding";

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function rasterize(
  blob: Blob,
  format: ImageOutput,
  width?: number,
  height?: number,
  quality = 0.9,
  signal?: AbortSignal,
): Promise<Blob> {
  signal?.throwIfAborted();
  const image = new Image();
  const stop = () => image.removeAttribute("src");
  signal?.addEventListener("abort", stop);
  const url = URL.createObjectURL(blob);
  try {
    image.src = url;
    await image.decode();
    signal?.throwIfAborted();
    const w =
      width ??
      (height
        ? Math.round((image.naturalWidth * height) / image.naturalHeight)
        : image.naturalWidth);
    const h =
      height ??
      (width
        ? Math.round((image.naturalHeight * width) / image.naturalWidth)
        : image.naturalHeight);
    if (
      !Number.isInteger(w) ||
      !Number.isInteger(h) ||
      w < 1 ||
      h < 1 ||
      w > 8192 ||
      h > 8192 ||
      w * h > 32_000_000
    )
      throw new Error(
        "Image dimensions must be 1–8192 px, up to 32 megapixels.",
      );
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    if (format === "jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, w, h);
    }
    context.drawImage(image, 0, 0, w, h);
    if (format === "bmp")
      return new Blob(
        [encodeBmp(w, h, context.getImageData(0, 0, w, h).data)],
        { type: "image/bmp" },
      );
    if (format === "ico") {
      const frames = [];
      for (const size of [16, 32, 48, 64, 128, 256]) {
        signal?.throwIfAborted();
        const icon = document.createElement("canvas");
        icon.width = icon.height = size;
        const ctx = icon.getContext("2d");
        if (!ctx) throw new Error("Canvas is unavailable.");
        const ratio = Math.min(size / w, size / h);
        ctx.drawImage(
          canvas,
          (size - w * ratio) / 2,
          (size - h * ratio) / 2,
          w * ratio,
          h * ratio,
        );
        const png = await new Promise<Blob>((resolve, reject) =>
          icon.toBlob(
            (value) =>
              value
                ? resolve(value)
                : reject(new Error("Icon encoding failed.")),
            "image/png",
          ),
        );
        frames.push({ size, png: new Uint8Array(await png.arrayBuffer()) });
      }
      return new Blob([encodeIco(frames)], { type: "image/x-icon" });
    }
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (output) => {
          if (!output || output.type !== `image/${format}`)
            reject(new Error("The browser cannot encode this format."));
          else resolve(output);
        },
        `image/${format}`,
        quality,
      ),
    );
  } finally {
    signal?.removeEventListener("abort", stop);
    URL.revokeObjectURL(url);
  }
}
