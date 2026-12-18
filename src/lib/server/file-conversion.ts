import { z } from "zod";
import { spawn } from "node:child_process";
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  documentOutputs,
  extension,
  VIDEO_INPUTS,
  VIDEO_OUTPUTS,
} from "../file-formats";

const probeSchema = z.object({
  format: z.object({ format_name: z.string() }),
  streams: z
    .array(
      z.object({
        codec_type: z.string(),
        width: z.number().int().optional(),
        height: z.number().int().optional(),
      }),
    )
    .max(64),
});
export function validateMedia(raw: string, expected: string) {
  const result = probeSchema.safeParse(JSON.parse(raw));
  if (
    !result.success ||
    !result.data.format.format_name.split(",").includes(expected) ||
    !result.data.streams.some((s) => ["audio", "video"].includes(s.codec_type))
  )
    throw new Error("Unsupported media content.");
  for (const { codec_type, width = 0, height = 0 } of result.data.streams) {
    if (
      codec_type === "video" &&
      (width < 1 ||
        height < 1 ||
        width > 8192 ||
        height > 8192 ||
        width * height > 32000000)
    )
      throw new Error("Invalid video dimensions.");
  }
  return result.data.streams;
}

export function runProcess(
  command: string,
  args: string[],
  input = "",
  timeout = 120_000,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      detached: process.platform !== "win32",
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "",
      stderr = "",
      failure = "";
    const stop = (message: string) => {
      if (failure) return;
      failure = message;
      if (child.pid && process.platform === "win32") {
        const killer = spawn(
          "taskkill",
          ["/pid", String(child.pid), "/T", "/F"],
          { windowsHide: true, stdio: "ignore" },
        );
        killer.on("error", () => child.kill("SIGKILL"));
      } else if (child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          child.kill("SIGKILL");
        }
      }
    };
    const abort = () => stop("Conversion was cancelled.");
    const timer = setTimeout(() => stop("Conversion timed out."), timeout);
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    };
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
      if (stdout.length > 1_000_000) stop("Engine output exceeded its limit.");
    });
    child.stderr.on("data", (chunk) => {
      if (stderr.length < 20_000) stderr += chunk.toString();
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      cleanup();
      reject(
        new Error(
          error.code === "ENOENT"
            ? "Conversion engine is unavailable. Configure the server engine paths or use the supplied Docker image."
            : "Unable to start conversion engine.",
        ),
      );
    });
    child.on("close", (code) => {
      cleanup();
      if (failure) reject(new Error(failure));
      else if (code === 0) resolve(stdout);
      else {
        // Only our Python adapter returns safe, structured errors.
        try {
          const result = JSON.parse(stdout);
          reject(new Error(result.error || "Conversion failed."));
        } catch {
          reject(
            new Error(
              stderr.includes("Stream map '0:a:0' matches no streams")
                ? "The source has no audio stream."
                : stderr.includes("Stream map '0:v:0' matches no streams")
                  ? "The source has no video stream."
                  : stderr.includes("No module named")
                    ? "PDF engine dependencies are unavailable. Install scripts/requirements-files.txt."
                    : "Conversion failed. The file may be damaged, encrypted or unsupported by this format.",
            ),
          );
        }
      }
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

const python = () =>
  process.env.PYTHON_PATH ||
  (process.platform === "win32" ? "python" : "python3");
async function officePath() {
  if (process.env.LIBREOFFICE_PATH) return process.env.LIBREOFFICE_PATH;
  if (process.platform === "win32") {
    const candidate = "C:\\Program Files\\LibreOffice\\program\\soffice.com";
    try {
      await access(candidate);
      return candidate;
    } catch {
      /* Fall back to PATH. */
    }
  }
  return "soffice";
}

export async function convertFiles(
  dir: string,
  files: { path: string; name: string }[],
  options: {
    kind: string;
    target: string;
    action: string;
    pages: string;
    passwords: string[];
    selection?: import("@/lib/file-contract").PageSelection[];
  },
  signal: AbortSignal,
) {
  const outputDir = path.join(dir, "output");
  await mkdir(outputDir);
  const first = files[0],
    ext = extension(first.name);
  if (options.kind === "document" || options.kind === "pdf") {
    await runProcess(
      python(),
      [
        path.join(process.cwd(), "scripts/validate-input.py"),
        ...files.map((file) => file.path),
      ],
      "",
      30000,
      signal,
    );
  }
  if (
    options.kind === "pdf" ||
    (options.kind === "document" && ext === "pdf")
  ) {
    if (options.kind === "document" && options.target !== "txt")
      throw new Error("PDF conversion supports text extraction only.");
    if (files.some((file) => extension(file.name) !== "pdf"))
      throw new Error("Select PDF files only.");
    const action = options.kind === "document" ? "text" : options.action;
    if (
      ![
        "inspect",
        "merge",
        "split",
        "reorder",
        "decrypt",
        "text",
        "organize",
        "organize-split",
      ].includes(action)
    )
      throw new Error("Unsupported PDF operation.");
    const name =
      action === "split" || action === "organize-split"
        ? "split-pages.zip"
        : action === "text"
          ? "document.txt"
          : "result.pdf";
    const output = path.join(outputDir, name);
    const raw = await runProcess(
      python(),
      [path.join(process.cwd(), "scripts/pdf-tools.py")],
      JSON.stringify({
        files: files.map((file) => file.path),
        output,
        action,
        pages: options.pages,
        passwords: options.passwords,
        selection: options.selection,
      }),
      120_000,
      signal,
    );
    const result = JSON.parse(raw);
    if (action === "inspect") return { info: result as { pages: number[] } };
    return { path: output, name };
  }
  if (files.length !== 1)
    throw new Error("Select one file for this conversion.");
  if (options.kind === "document") {
    if (!documentOutputs(first.name).includes(options.target))
      throw new Error("Unsupported document conversion.");
    // Each conversion uses an isolated profile with macros disabled.
    const profile = path.join(dir, "office-profile");
    await mkdir(path.join(profile, "user"), { recursive: true });
    await writeFile(
      path.join(profile, "user/registrymodifications.xcu"),
      '<?xml version="1.0"?><oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item><item oor:path="/org.openoffice.Office.Common/Load"><prop oor:name="UpdateDocMode" oor:op="fuse"><value>0</value></prop></item></oor:items>',
    );
    let inputPath = first.path;
    if (ext === "md") {
      inputPath = path.join(dir, "input.txt");
      await writeFile(inputPath, await readFile(first.path));
    }
    await runProcess(
      await officePath(),
      [
        `-env:UserInstallation=${pathToFileURL(profile).href}`,
        "--headless",
        "--nologo",
        "--nodefault",
        "--norestore",
        "--convert-to",
        options.target,
        "--outdir",
        outputDir,
        inputPath,
      ],
      "",
      120_000,
      signal,
    );
    const outputs = (await readdir(outputDir)).filter(
      (file) => extension(file) === options.target,
    );
    if (outputs.length !== 1)
      throw new Error(
        "No output was produced. Check whether this document is encrypted or unsupported.",
      );
    if (options.target === "html") {
      const archive = path.join(dir, "converted-html.zip");
      await runProcess(
        python(),
        [
          "-c",
          "import shutil,sys; shutil.make_archive(sys.argv[1], 'zip', sys.argv[2])",
          archive.slice(0, -4),
          outputDir,
        ],
        "",
        30_000,
        signal,
      );
      return { path: archive, name: "converted-html.zip" };
    }
    return {
      path: path.join(outputDir, outputs[0]),
      name: `converted.${options.target}`,
    };
  }
  if (options.kind === "video") {
    if (!VIDEO_INPUTS.includes(ext) || !VIDEO_OUTPUTS.includes(options.target))
      throw new Error("Unsupported media format.");
    const inputFormats: Record<string, string> = {
      mp4: "mov",
      m4v: "mov",
      mov: "mov",
      m4a: "mov",
      webm: "matroska",
      mkv: "matroska",
      avi: "avi",
      mpg: "mpeg",
      mpeg: "mpeg",
      wmv: "asf",
      flv: "flv",
      gif: "gif",
      mp3: "mp3",
      wav: "wav",
      aac: "aac",
      ogg: "ogg",
      flac: "flac",
    };
    const probe = await runProcess(
      process.env.FFPROBE_PATH || "ffprobe",
      [
        "-v",
        "error",
        "-protocol_whitelist",
        "file,pipe",
        "-max_pixels",
        "32000000",
        "-show_entries",
        "format=format_name:stream=codec_type,width,height",
        "-of",
        "json",
        first.path,
      ],
      "",
      20000,
      signal,
    );
    const streams = validateMedia(probe, inputFormats[ext]);
    const formats: Record<string, string[]> = {
      mp4: [
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
      ],
      mov: ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"],
      webm: [
        "-c:v",
        "libvpx-vp9",
        "-deadline",
        "realtime",
        "-cpu-used",
        "6",
        "-c:a",
        "libopus",
      ],
      mkv: ["-c:v", "libx264", "-preset", "fast", "-c:a", "aac"],
      avi: ["-c:v", "mpeg4", "-q:v", "5", "-c:a", "libmp3lame"],
      gif: ["-an", "-vf", "fps=10,scale=640:-1:flags=lanczos", "-t", "30"],
      mp3: ["-vn", "-c:a", "libmp3lame", "-b:a", "192k"],
      wav: ["-vn", "-c:a", "pcm_s16le"],
      ogg: ["-vn", "-c:a", "libvorbis"],
      flac: ["-vn", "-c:a", "flac"],
      aac: ["-vn", "-c:a", "aac", "-b:a", "192k"],
    };
    const name = `converted.${options.target}`,
      output = path.join(outputDir, name);
    const audioOnly = ["mp3", "wav", "ogg", "flac", "aac"].includes(
      options.target,
    );
    if (
      options.target === "gif" &&
      !streams.some((s) => s.codec_type === "video")
    )
      throw new Error("The source has no video stream.");
    if (audioOnly && !streams.some((s) => s.codec_type === "audio"))
      throw new Error("The source has no audio stream.");
    await runProcess(
      process.env.FFMPEG_PATH || "ffmpeg",
      [
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-protocol_whitelist",
        "file,pipe",
        "-max_pixels",
        "32000000",
        "-f",
        inputFormats[ext],
        "-i",
        first.path,
        "-map",
        audioOnly ? "0:a:0" : options.target === "gif" ? "0:v:0" : "0:v:0?",
        ...(!audioOnly && options.target !== "gif" ? ["-map", "0:a:0?"] : []),
        "-map_metadata",
        "-1",
        "-threads",
        "2",
        ...(!audioOnly && options.target !== "gif"
          ? ["-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2"]
          : []),
        ...formats[options.target],
        output,
      ],
      "",
      180_000,
      signal,
    );
    return { path: output, name };
  }
  throw new Error("Unknown conversion tool.");
}
