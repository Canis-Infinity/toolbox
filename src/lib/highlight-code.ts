import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import json from "highlight.js/lib/languages/json";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import markdown from "highlight.js/lib/languages/markdown";
import yaml from "highlight.js/lib/languages/yaml";
import python from "highlight.js/lib/languages/python";
import java from "highlight.js/lib/languages/java";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import go from "highlight.js/lib/languages/go";
import rust from "highlight.js/lib/languages/rust";
import sql from "highlight.js/lib/languages/sql";
import bash from "highlight.js/lib/languages/bash";
import ini from "highlight.js/lib/languages/ini";
import nginx from "highlight.js/lib/languages/nginx";

const highlighter = hljs.newInstance();
const languages = {
  javascript,
  typescript,
  json,
  xml,
  css,
  markdown,
  yaml,
  python,
  java,
  c,
  cpp,
  csharp,
  go,
  rust,
  sql,
  bash,
  ini,
  nginx,
};
for (const [name, grammar] of Object.entries(languages)) {
  highlighter.registerLanguage(name, grammar);
}
highlighter.registerAliases("shell", { languageName: "bash" });
highlighter.registerAliases("jsx", { languageName: "javascript" });
highlighter.registerAliases("html", { languageName: "xml" });

export function highlightCode(code: string, language: string) {
  if (!highlighter.getLanguage(language)) return null;
  const { value } = highlighter.highlight(code, {
    language,
    ignoreIllegals: true,
  });
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS: ["span"],
    ALLOWED_ATTR: ["class"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
