import { request as send } from "node:http";
import { pipeline } from "node:stream/promises";

export const runtime = "nodejs";
export const maxDuration = 240;

export async function POST(request: Request): Promise<Response> {
  const socketPath = process.env.CONVERSION_SOCKET;
  if (!socketPath) {
    if (process.env.NODE_ENV === "development") {
      const { handleFiles } = await import("@/lib/server/file-handler");
      return handleFiles(request);
    }
    return unavailable();
  }
  const body = request.body;
  if (!body)
    return Response.json(
      { code: "failed", error: "Empty upload" },
      { status: 400 },
    );
  const type = request.headers.get("content-type") || "";
  if (!type.startsWith("multipart/form-data"))
    return Response.json(
      { code: "unsupported", error: "Invalid upload" },
      { status: 400 },
    );
  const length = request.headers.get("content-length");
  if (length && Number(length) > 100 * 1024 * 1024 + 65536)
    return Response.json(
      { code: "tooLarge", error: "Upload too large" },
      { status: 413 },
    );
  return new Promise((resolve) => {
    const upstream = send(
      {
        socketPath,
        path: "/convert",
        method: "POST",
        signal: request.signal,
        headers: {
          "content-type": type,
          ...(length ? { "content-length": length } : {}),
        },
      },
      (response) => {
        const headers = new Headers({
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        });
        for (const name of ["content-type", "content-disposition"]) {
          const value = response.headers[name];
          if (typeof value === "string") headers.set(name, value);
        }
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            response.on("data", (data: Buffer) => {
              controller.enqueue(data);
              if ((controller.desiredSize ?? 0) <= 0) response.pause();
            });
            response.on("end", () => controller.close());
            response.on("error", (error) => controller.error(error));
          },
          pull() {
            response.resume();
          },
          cancel() {
            response.destroy();
          },
        });
        resolve(new Response(stream, { status: response.statusCode, headers }));
      },
    );
    upstream.setTimeout(235000, () => upstream.destroy());
    upstream.on("error", () => resolve(unavailable()));
    const reader = body.getReader();
    async function* chunks() {
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) return;
          yield part.value;
        }
      } finally {
        reader.releaseLock();
      }
    }
    pipeline(chunks(), upstream).catch(() => resolve(unavailable()));
  });
}
function unavailable() {
  return Response.json(
    { code: "engineUnavailable", error: "Conversion service unavailable" },
    { status: 503 },
  );
}
