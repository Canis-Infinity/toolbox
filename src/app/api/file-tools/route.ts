import { fileErrorCode } from "@/lib/file-errors";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { convertFiles } from "@/lib/server/file-conversion";
import { extension } from "@/lib/file-formats";
import { pageSelectionSchema } from "@/lib/file-contract";

export const runtime = "nodejs";
export const maxDuration = 240;
let active = 0;
const MAX_UPLOAD = 100 * 1024 * 1024;
export async function POST(request: Request) {
  if (active >= 2)
    return Response.json(
      {
        code: "busy",
        error: "Conversion server is busy. Please retry shortly.",
      },
      { status: 429 }
    );
  active++;
  let dir = "";
  try {
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data"))
      throw new Error("Upload files using multipart/form-data.");
    if (Number(request.headers.get("content-length")) > MAX_UPLOAD + 65536)
      throw new Error("Upload exceeds 100 MB.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Select a file.");
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_UPLOAD + 65536) {
        await reader.cancel();
        throw new Error("Upload exceeds 100 MB.");
      }
      chunks.push(value);
    }
    const form = await new Response(Buffer.concat(chunks), {
      headers: { "Content-Type": request.headers.get("content-type")! },
    }).formData();
    const files = form
      .getAll("files")
      .filter((file): file is File => file instanceof File);
    if (!files.length || files.length > 20 || files.some((file) => !file.size))
      throw new Error("Select 1–20 non-empty files.");
    const kind = String(form.get("kind") || "");
    if (
      kind !== "video" &&
      files.reduce((sum, file) => sum + file.size, 0) > 30 * 1024 * 1024
    )
      throw new Error("Documents and PDFs are limited to 30 MB per request.");
    const passwords: unknown = JSON.parse(
      String(form.get("passwords") || "[]")
    );
    if (
      !Array.isArray(passwords) ||
      passwords.some(
        (password) => typeof password !== "string" || password.length > 1024
      )
    )
      throw new Error("Invalid password input.");
    dir = await mkdtemp(path.join(os.tmpdir(), "toolbox-convert-"));
    const saved: { name: string; path: string }[] = [];
    for (const [index, file] of files.entries()) {
      const ext = extension(file.name);
      if (!/^[a-z0-9]{1,8}$/.test(ext))
        throw new Error("Unsupported file extension.");
      const filePath = path.join(dir, `input-${index}.${ext}`);
      await writeFile(filePath, Buffer.from(await file.arrayBuffer()));
      saved.push({ name: file.name, path: filePath });
    }
    const result = await convertFiles(
      dir,
      saved,
      {
        kind,
        target: String(form.get("target") || ""),
        action: String(form.get("action") || ""),
        pages: String(form.get("pages") || ""),
        passwords,
        selection: form.has("selection")
          ? pageSelectionSchema.parse(JSON.parse(String(form.get("selection"))))
          : undefined,
      },
      request.signal
    );
    if (result.info)
      return Response.json(result.info, {
        headers: { "Cache-Control": "no-store" },
      });
    if (!result.path || !result.name)
      throw new Error("No output was produced.");
    if ((await stat(result.path)).size > 150 * 1024 * 1024)
      throw new Error("Output exceeds the 150 MB download limit.");
    const data = await readFile(result.path);
    const types: Record<string, string> = {
      pdf: "application/pdf",
      zip: "application/zip",
      txt: "text/plain;charset=utf-8",
      mp4: "video/mp4",
      webm: "video/webm",
      gif: "image/gif",
    };
    return new Response(data, {
      headers: {
        "Content-Type":
          types[extension(result.name)] || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${result.name}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return Response.json(
      {
        code: fileErrorCode(error),
        error: error instanceof Error ? error.message : "Conversion failed.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    try {
      if (dir) await rm(dir, { recursive: true, force: true });
    } finally {
      active--;
    }
  }
}
