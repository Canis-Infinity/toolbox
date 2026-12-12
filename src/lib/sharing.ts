import { Parser } from "htmlparser2";

export type SharingReport = ReturnType<typeof parseSharingHtml> & {
  fetchedAt: string;
  status: number;
  finalUrl: string;
  redirects: { url: string; status: number }[];
};

export function webUrl(value: string, base?: string): string | null {
  if (!value.trim()) return null;
  try {
    const url = new URL(value, base);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function parseSharingHtml(html: string, url: string) {
  const tags: { name: string; content: string }[] = [];
  let title = "",
    inTitle = false,
    canonical = "",
    base = url,
    baseSeen = false;
  const parser = new Parser(
    {
      onopentag(name, attrs) {
        if (name === "title") inTitle = true;
        if (name === "base" && attrs.href && !baseSeen) {
          base = webUrl(attrs.href, url) || url;
          baseSeen = true;
        }
        if (name === "meta") {
          const key = (attrs.property || attrs.name || "").toLowerCase();
          if (key && attrs.content !== undefined)
            tags.push({ name: key, content: attrs.content });
        }
        if (
          name === "link" &&
          attrs.rel?.toLowerCase().split(/\s+/).includes("canonical") &&
          !canonical
        )
          canonical = attrs.href || "";
      },
      ontext(value) {
        if (inTitle) title += value;
      },
      onclosetag(name) {
        if (name === "title") inTitle = false;
      },
    },
    { decodeEntities: true },
  );
  parser.write(html);
  parser.end();
  const value = (name: string) =>
    tags.find((tag) => tag.name === name)?.content.trim() || "";
  const missing = ["og:title", "og:type", "og:image", "og:url"].filter(
    (name) => !value(name),
  );
  const duplicates = [
    ...new Set(
      tags
        .filter(
          (tag, index) =>
            tags.findIndex((other) => other.name === tag.name) !== index,
        )
        .map((tag) => tag.name),
    ),
  ];
  return {
    tags,
    missing,
    duplicates,
    canonical: webUrl(canonical || value("og:url"), base),
    preview: {
      title: value("og:title") || title.trim(),
      description: value("og:description") || value("description"),
      image: webUrl(value("og:image:secure_url") || value("og:image"), base),
      site: value("og:site_name") || new URL(url).hostname,
    },
    twitter: {
      title: value("twitter:title") || value("og:title") || title.trim(),
      description:
        value("twitter:description") ||
        value("og:description") ||
        value("description"),
      image: webUrl(value("twitter:image") || value("og:image"), base),
      card: value("twitter:card"),
    },
  };
}
