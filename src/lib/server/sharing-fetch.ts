import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import ipaddr from "ipaddr.js";
import { parseSharingHtml, type SharingReport } from "../sharing";

export function isPublicAddress(address: string): boolean {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

export function validateFetchUrl(value: string): URL {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !["80", "443"].includes(url.port))
  )
    throw new Error(
      "Only public HTTP(S) URLs on ports 80 and 443 are supported.",
    );
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    (ipaddr.isValid(host) && !isPublicAddress(host))
  )
    throw new Error("Private and reserved addresses are not allowed.");
  url.hash = "";
  return url;
}

async function readPage(
  url: URL,
  signal: AbortSignal,
): Promise<{ status: number; location?: string; html: string }> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = await new Promise<{ address: string; family: number }[]>(
    (resolve, reject) => {
      const abort = () => reject(new Error("Website lookup timed out."));
      if (signal.aborted) {
        abort();
        return;
      }
      signal.addEventListener("abort", abort, { once: true });
      lookup(host, { all: true })
        .then(resolve, reject)
        .finally(() => signal.removeEventListener("abort", abort));
    },
  );
  signal.throwIfAborted();
  if (
    !addresses.length ||
    addresses.some((entry) => !isPublicAddress(entry.address))
  )
    throw new Error("Private and reserved addresses are not allowed.");
  const address = addresses[0];
  return new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? https : http).get(
      url,
      {
        signal,
        agent: false,
        family: address.family,
        // Pin the validated address through connection establishment (including redirects).
        lookup: (_hostname, _options, callback) =>
          callback(null, address.address, address.family),
        headers: {
          "User-Agent": "ToolboxSharingDebugger/1.0",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Encoding": "identity",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if ([301, 302, 303, 307, 308].includes(status)) {
          response.destroy();
          resolve({ status, location: response.headers.location, html: "" });
          return;
        }
        if (
          !/text\/html|application\/xhtml\+xml/i.test(
            response.headers["content-type"] || "",
          )
        ) {
          response.destroy();
          reject(new Error(`HTTP ${status}: response is not HTML.`));
          return;
        }
        if (
          response.headers["content-encoding"] &&
          response.headers["content-encoding"] !== "identity"
        ) {
          response.destroy();
          reject(new Error("Server returned an unsupported content encoding."));
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 2_000_000) {
            response.destroy(new Error("HTML exceeds the 2 MB limit."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          const charset =
            /charset\s*=\s*["']?([^;\s"']+)/i.exec(
              response.headers["content-type"] || "",
            )?.[1] || "utf-8";
          try {
            resolve({
              status,
              html: new TextDecoder(charset).decode(Buffer.concat(chunks)),
            });
          } catch {
            reject(new Error("Unsupported HTML character encoding."));
          }
        });
        response.on("error", reject);
      },
    );
    request.on("error", reject);
  });
}

export async function fetchSharingReport(
  input: string,
): Promise<SharingReport> {
  let url = validateFetchUrl(
    input.includes("://") ? input : `https://${input}`,
  );
  const redirects: SharingReport["redirects"] = [];
  const signal = AbortSignal.timeout(15_000);
  for (let count = 0; count <= 5; count++) {
    const page = await readPage(url, signal);
    redirects.push({ url: url.href, status: page.status });
    if ([301, 302, 303, 307, 308].includes(page.status)) {
      if (!page.location)
        throw new Error("Redirect response has no Location header.");
      url = validateFetchUrl(new URL(page.location, url).href);
      continue;
    }
    return {
      ...parseSharingHtml(page.html, url.href),
      status: page.status,
      finalUrl: url.href,
      redirects,
      fetchedAt: new Date().toISOString(),
    };
  }
  throw new Error("Too many redirects (maximum 5).");
}
