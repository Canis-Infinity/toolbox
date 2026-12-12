// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseSharingHtml } from "@/lib/sharing";
import { isPublicAddress, validateFetchUrl } from "@/lib/server/sharing-fetch";

describe("sharing metadata", () => {
  it("does not invent missing image or canonical metadata", () => {
    const result = parseSharingHtml(
      "<title>Page</title>",
      "https://example.com/",
    );
    expect(result.canonical).toBeNull();
    expect(result.preview.image).toBeNull();
    expect(result.twitter.image).toBeNull();
  });
  it("decodes entities, resolves relative URLs and keeps repeated metadata", () => {
    const result = parseSharingHtml(
      '<title>Fallback &amp; title</title><base href="/assets/"><meta content="A &amp; B" property="og:title"><meta property="og:image" content="one.png"><meta property="og:image" content="two.png"><link rel="canonical" href="../home"><meta name="twitter:title" content="Social title">',
      "https://example.com/page",
    );
    expect(result.preview.title).toBe("A & B");
    expect(result.preview.image).toBe("https://example.com/assets/one.png");
    expect(result.twitter.title).toBe("Social title");
    expect(result.canonical).toBe("https://example.com/home");
    expect(result.duplicates).toEqual(["og:image"]);
    expect(result.missing).toEqual(["og:type", "og:url"]);
  });
  it("does not produce active script or data URLs", () => {
    const result = parseSharingHtml(
      '<meta property="og:image" content="javascript:alert(1)"><link rel="canonical" href="data:text/html,evil">',
      "https://example.com",
    );
    expect(result.preview.image).toBeNull();
    expect(result.canonical).toBeNull();
  });
});

describe("public website fetch boundaries", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.1.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
  ])("rejects %s", (ip) => expect(isPublicAddress(ip)).toBe(false));
  it.each([
    "http://127.1",
    "http://0x7f000001",
    "http://[::1]",
    "file:///etc/passwd",
    "https://user:pass@example.com",
    "http://example.com:3000",
  ])("rejects URL %s", (url) => expect(() => validateFetchUrl(url)).toThrow());
  it("accepts a normal public address and HTTPS URL", () => {
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    expect(validateFetchUrl("https://example.com/#fragment").href).toBe(
      "https://example.com/",
    );
  });
});
