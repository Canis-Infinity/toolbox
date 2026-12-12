import { fetchSharingReport } from "@/lib/server/sharing-fetch";

export const runtime = "nodejs";
let active = 0;
export async function POST(request: Request) {
  if (active >= 4)
    return Response.json(
      { error: "Server is busy. Try again shortly." },
      { status: 429 },
    );
  active++;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("URL is required.");
    const parts: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) {
        await reader.cancel();
        throw new Error("Request is too large.");
      }
      parts.push(value);
    }
    const body = JSON.parse(Buffer.concat(parts).toString("utf8"));
    if (
      typeof body.url !== "string" ||
      !body.url.trim() ||
      body.url.length > 2048
    )
      throw new Error("Enter a valid URL (maximum 2,048 characters).");
    const report = await fetchSharingReport(body.url.trim());
    return Response.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to fetch this website.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    active--;
  }
}
