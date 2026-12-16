import { describe, expect, it } from "vitest";
import { highlightCode } from "@/lib/highlight-code";
import { CODE_EXAMPLES, CODE_FORMAT_LANGUAGES } from "@/lib/tools/code-config";

describe("highlighted output", () => {
  const examples: Record<string, string> = {
    ...CODE_EXAMPLES,
    ini: "[server]\nport=8080",
    nginx: "server { listen 8080; }",
    jsx: "export default function Icon() { return <svg />; }",
  };

  it.each([...CODE_FORMAT_LANGUAGES, "ini", "nginx", "jsx"])(
    "preserves %s source and adds tokens",
    (language) => {
      const source = examples[language];
      const element = document.createElement("code");
      element.innerHTML = highlightCode(source, language) ?? "";
      expect(element.textContent).toBe(source);
      expect(element.querySelector('span[class*="hljs-"]')).not.toBeNull();
    }
  );

  it("renders HTML and multiline strings without creating active elements", () => {
    const source =
      '<img src="missing" onerror="bad()">\n<!-- comment\ncontinued -->';
    const element = document.createElement("code");
    element.innerHTML = highlightCode(source, "html") ?? "";
    expect(element.textContent).toBe(source);
    expect(element.querySelector("img, [onerror]")).toBeNull();
    expect(element.querySelector(".hljs-comment")?.textContent).toContain(
      "continued"
    );
  });

  it("leaves non-code values as plain text", () => {
    expect(highlightCode("data:image/svg+xml,...", "text")).toBeNull();
  });
});
