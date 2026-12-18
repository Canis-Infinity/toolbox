import { createServer } from "node:http";
import { rmSync } from "node:fs";
import { handleFiles } from "../src/lib/server/file-handler";

const socket = process.env.CONVERSION_SOCKET;
rmSync(socket, { force: true });
process.umask(0o077);
const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.end("ok");
    return;
  }
  if (req.method !== "POST" || req.url !== "/convert") {
    res.writeHead(404).end();
    return;
  }
  const abort = new AbortController();
  res.once("close", () => abort.abort());
  try {
    const request = new Request("http://localhost/convert", {
      method: "POST",
      headers: req.headers,
      body: req,
      duplex: "half",
      signal: abort.signal,
    });
    const result = await handleFiles(request);
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
server.requestTimeout = 45000;
server.listen(socket);
