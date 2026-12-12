import { cp, mkdir } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("pdfjs-dist/package.json"));
const output = path.resolve("public/pdfjs");
await mkdir(output, { recursive: true });
await cp(path.join(root, "LICENSE"), path.join(output, "LICENSE"));
await cp(
  path.join(root, "build/pdf.worker.min.mjs"),
  path.join(output, "pdf.worker.min.mjs"),
);
for (const dir of ["cmaps", "standard_fonts", "wasm"])
  await cp(path.join(root, dir), path.join(output, dir), { recursive: true });
