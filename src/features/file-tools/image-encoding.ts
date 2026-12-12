export const IMAGE_OUTPUTS = ["png", "jpeg", "webp", "ico", "bmp"] as const;
export type ImageOutput = (typeof IMAGE_OUTPUTS)[number];
export function isImageOutput(value: string): value is ImageOutput {
  return IMAGE_OUTPUTS.some((format) => format === value);
}

// ICO embeds PNG frames, preserving transparency at standard Windows icon sizes.
export function encodeIco(
  frames: { size: number; png: Uint8Array }[],
): Uint8Array<ArrayBuffer> {
  if (
    !frames.length ||
    frames.length > 256 ||
    frames.some(({ size }) => !Number.isInteger(size) || size < 1 || size > 256)
  )
    throw new Error("Invalid icon sizes.");
  const headerSize = 6 + frames.length * 16;
  const bytes = new Uint8Array(
    headerSize + frames.reduce((sum, frame) => sum + frame.png.length, 0),
  );
  const view = new DataView(bytes.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, frames.length, true);
  let offset = headerSize;
  frames.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    bytes[entry] = bytes[entry + 1] = size === 256 ? 0 : size;
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, png.length, true);
    view.setUint32(entry + 12, offset, true);
    bytes.set(png, offset);
    offset += png.length;
  });
  return bytes;
}

export function encodeBmp(
  width: number,
  height: number,
  rgba: Uint8ClampedArray,
): Uint8Array<ArrayBuffer> {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width * height > 32_000_000 ||
    rgba.length !== width * height * 4
  )
    throw new Error("Invalid bitmap dimensions.");
  const stride = Math.ceil((width * 3) / 4) * 4;
  const bytes = new Uint8Array(54 + stride * height);
  const view = new DataView(bytes.buffer);
  bytes.set([0x42, 0x4d]);
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, stride * height, true);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const dest = 54 + (height - 1 - y) * stride + x * 3;
      const alpha = rgba[src + 3] / 255;
      for (let c = 0; c < 3; c++)
        bytes[dest + c] = Math.round(
          rgba[src + 2 - c] * alpha + 255 * (1 - alpha),
        );
    }
  return bytes;
}
