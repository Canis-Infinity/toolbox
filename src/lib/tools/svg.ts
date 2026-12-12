import DOMPurify from "dompurify";

export const SVG_EXAMPLE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 64 64">\n  <rect width="64" height="64" rx="16" fill="#2563EB"/>\n  <g fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">\n    <path d="M24 22 14 32 24 42M40 22 50 32 40 42M37 16 27 48"/>\n  </g>\n</svg>';

export function prepareSvg(input: string) {
  if (input.length > 1_000_000) throw new Error("SVG exceeds the 1 MB limit.");
  const doc = new DOMParser().parseFromString(input, "image/svg+xml");
  if (
    doc.querySelector("parsererror") ||
    doc.documentElement.localName !== "svg"
  )
    throw new Error("Invalid SVG XML.");
  const clean = DOMPurify.sanitize(input, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: [
      "style",
      "foreignObject",
      "animate",
      "animateMotion",
      "animateTransform",
      "set",
    ],
    FORBID_ATTR: ["style"],
  });
  const safe = new DOMParser().parseFromString(clean, "image/svg+xml");
  if (safe.querySelector("parsererror"))
    throw new Error("Unable to sanitize SVG.");
  for (const element of safe.querySelectorAll("*"))
    for (const attr of Array.from(element.attributes)) {
      if (
        (attr.localName === "href" && !attr.value.startsWith("#")) ||
        (/url\s*\(/i.test(attr.value) &&
          !/^url\(\s*['"]?#[\w.-]+['"]?\s*\)$/i.test(attr.value))
      )
        element.removeAttributeNode(attr);
    }
  const root = safe.documentElement;
  root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const viewBox = root
    .getAttribute("viewBox")
    ?.split(/[\s,]+/)
    .map(Number);
  const dimension = (key: string, fallback: number) => {
    const raw = root.getAttribute(key);
    return raw && /^\d+(\.\d+)?(px)?$/.test(raw)
      ? Math.round(parseFloat(raw))
      : fallback;
  };
  return {
    source: new XMLSerializer().serializeToString(root),
    width: dimension("width", viewBox?.[2] || 400),
    height: dimension("height", viewBox?.[3] || 400),
  };
}

export function transformSvg(
  source: string,
  operation: "rotate" | "horizontal" | "vertical",
): string {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = doc.documentElement;
  const dimensions = prepareSvg(source);
  const [x, y, width, height] = root
    .getAttribute("viewBox")
    ?.split(/[\s,]+/)
    .map(Number) || [0, 0, dimensions.width, dimensions.height];
  if (
    ![x, y, width, height].every(Number.isFinite) ||
    width <= 0 ||
    height <= 0
  )
    throw new Error("Invalid SVG viewBox.");
  const group = doc.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute(
    "transform",
    operation === "rotate"
      ? `translate(${x + height} ${y}) rotate(90) translate(${-x} ${-y})`
      : operation === "horizontal"
        ? `translate(${2 * x + width} 0) scale(-1 1)`
        : `translate(0 ${2 * y + height}) scale(1 -1)`,
  );
  while (root.firstChild) group.appendChild(root.firstChild);
  root.appendChild(group);
  if (operation === "rotate") {
    root.setAttribute("viewBox", `${x} ${y} ${height} ${width}`);
    root.setAttribute("width", String(dimensions.height));
    root.setAttribute("height", String(dimensions.width));
  }
  return new XMLSerializer().serializeToString(root);
}

export function svgComponent(source: string, native = false): string {
  const root = new DOMParser().parseFromString(
    source,
    "image/svg+xml",
  ).documentElement;
  const nativeNames: Record<string, string> = {
    svg: "Svg",
    path: "Path",
    circle: "Circle",
    rect: "Rect",
    ellipse: "Ellipse",
    line: "Line",
    polyline: "Polyline",
    polygon: "Polygon",
    g: "G",
    defs: "Defs",
    clipPath: "ClipPath",
    mask: "Mask",
    linearGradient: "LinearGradient",
    radialGradient: "RadialGradient",
    stop: "Stop",
    text: "Text",
    tspan: "TSpan",
    use: "Use",
    symbol: "Symbol",
  };
  const imports = new Set<string>();
  function serialize(element: Element, depth: number): string {
    if (native && !nativeNames[element.localName])
      throw new Error(
        `React Native export does not support <${element.localName}>. Use React or SVG output.`,
      );
    const name = native ? nativeNames[element.localName] : element.localName;
    if (native && name !== "Svg") imports.add(name);
    const attributes = Array.from(element.attributes)
      .filter((attr) => !native || !["xmlns", "version"].includes(attr.name))
      .map((attr) => {
        const aliases: Record<string, string> = {
          class: "className",
          "xlink:href": "xlinkHref",
          "xml:space": "xmlSpace",
          "xmlns:xlink": "xmlnsXlink",
          tabindex: "tabIndex",
        };
        const key =
          aliases[attr.name] ||
          (/^(aria|data)-/.test(attr.name)
            ? attr.name
            : attr.name.replace(/-([a-z])/g, (_, letter: string) =>
                letter.toUpperCase(),
              ));
        return `${key}={${JSON.stringify(attr.value)}}`;
      })
      .join(" ");
    const indent = "  ".repeat(depth);
    const start = `${indent}<${name}${attributes ? ` ${attributes}` : ""}${
      depth === 2 ? " {...props}" : ""
    }`;
    const children = Array.from(element.childNodes)
      .map((child) =>
        child.nodeType === 1
          ? serialize(child as Element, depth + 1)
          : child.nodeType === 3 && child.textContent?.trim()
            ? `${"  ".repeat(depth + 1)}{${JSON.stringify(child.textContent)}}`
            : "",
      )
      .filter(Boolean);
    return children.length
      ? `${start}>\n${children.join("\n")}\n${indent}</${name}>`
      : `${start} />`;
  }
  const body = serialize(root, 2);
  return `${
    native
      ? `import Svg${
          imports.size ? `, { ${[...imports].sort().join(", ")} }` : ""
        } from "react-native-svg";`
      : 'import * as React from "react";'
  }\n\nexport default function SvgIcon(props) {\n  return (\n${body}\n  );\n}\n`;
}
