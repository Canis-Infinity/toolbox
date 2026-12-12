// Bundle with esbuild for execution in the file-engine Docker image (see docs/file-tools.md).
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { convertFiles, runProcess } from "../src/lib/server/file-conversion";

async function main() {
  const root = await mkdtemp(path.join(os.tmpdir(), "toolbox-integration-"));
  const signal = new AbortController().signal;
  const python = process.env.PYTHON_PATH || "python";
  async function convert(
    file: string,
    kind: string,
    target: string,
    action = "",
    pages = "",
    passwords: string[] = []
  ) {
    const dir = await mkdtemp(path.join(root, "job-"));
    return convertFiles(
      dir,
      [{ name: path.basename(file), path: file }],
      { kind, target, action, pages, passwords },
      signal
    );
  }
  try {
    const text = path.join(root, "sample.txt");
    await writeFile(
      text,
      "Toolbox document verification\nTraditional Chinese: 繁體中文測試\n"
    );
    const docx = await convert(text, "document", "docx");
    assert.ok(docx.path);
    const pdf = await convert(docx.path!, "document", "pdf");
    assert.ok(pdf.path);
    assert.equal((await readFile(pdf.path!)).subarray(0, 4).toString(), "%PDF");
    const extracted = await convert(pdf.path!, "document", "txt");
    assert.match(
      await readFile(extracted.path!, "utf8"),
      /Toolbox document verification/
    );
    const csv = path.join(root, "sample.csv");
    await writeFile(csv, "Name,Count\nApple,3\nBanana,5\n");
    const xlsx = await convert(csv, "document", "xlsx");
    assert.ok(xlsx.path);
    const sheetPdf = await convert(xlsx.path!, "document", "pdf");
    assert.ok(sheetPdf.path);
    const html = await convert(docx.path!, "document", "html");
    assert.equal(html.name, "converted-html.zip");
    assert.equal((await readFile(html.path!)).subarray(0, 2).toString(), "PK");
    console.log(
      "PASS: TXT → DOCX → PDF → text; CSV → XLSX → PDF; HTML archive"
    );
    const encrypted = path.join(root, "encrypted.pdf");
    await runProcess(python, [
      "-c",
      "from pypdf import PdfReader,PdfWriter; import sys; w=PdfWriter(clone_from=PdfReader(sys.argv[1])); w.encrypt('test-pass',algorithm='AES-256'); w.write(sys.argv[2])",
      pdf.path!,
      encrypted,
    ]);
    await assert.rejects(
      convert(encrypted, "pdf", "", "decrypt", "", ["wrong"]),
      /password/
    );
    const decrypted = await convert(encrypted, "pdf", "", "decrypt", "", [
      "test-pass",
    ]);
    const status = await runProcess(python, [
      "-c",
      "from pypdf import PdfReader; import sys; assert not PdfReader(sys.argv[1]).is_encrypted; print('OK')",
      decrypted.path!,
    ]);
    assert.match(status, /OK/);
    console.log("PASS: AES PDF rejects wrong password and decrypts correctly");
    const audio = path.join(root, "sample.m4a");
    await runProcess("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=1",
      "-c:a",
      "aac",
      audio,
    ]);
    const audioMp4 = await convert(audio, "video", "mp4");
    const audioProbe = JSON.parse(
      await runProcess("ffprobe", [
        "-v",
        "error",
        "-show_streams",
        "-of",
        "json",
        audioMp4.path!,
      ])
    );
    assert.ok(
      audioProbe.streams.some(
        (stream: { codec_type: string }) => stream.codec_type === "audio"
      )
    );
    await assert.rejects(convert(audio, "video", "gif"), /no video stream/);
    console.log("PASS: M4A → MP4 preserves audio; GIF reports missing video");
    const video = path.join(root, "sample.mp4");
    await runProcess(process.env.FFMPEG_PATH || "ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=red:s=160x120:d=1",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=1",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      video,
    ]);
    for (const format of [
      "webm",
      "mov",
      "mkv",
      "avi",
      "gif",
      "mp3",
      "wav",
      "ogg",
      "flac",
      "aac",
    ]) {
      const result = await convert(video, "video", format);
      assert.ok((await readFile(result.path!)).length > 100);
      const probe = await runProcess("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "json",
        result.path!,
      ]);
      assert.ok(Number(JSON.parse(probe).format.duration) > 0);
    }
    console.log(
      "PASS: actual video conversion to 10 video/audio/image formats"
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
