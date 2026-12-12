import { describe, expect, it } from "vitest";
import {
  prepareSvg,
  svgComponent,
  transformSvg,
  SVG_EXAMPLE,
} from "@/lib/tools/svg";

describe("SVG preparation and component export", () => {
  it("rotates non-square viewBoxes without cropping and supports flipping", () => {
    const rotated = prepareSvg(
      transformSvg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="10 20 200 100"><rect x="10" y="20" width="200" height="100"/></svg>',
        "rotate",
      ),
    );
    expect(rotated.width).toBe(100);
    expect(rotated.height).toBe(200);
    expect(rotated.source).toContain('viewBox="10 20 100 200"');
    expect(transformSvg(rotated.source, "horizontal")).toContain("scale(-1 1)");
  });
  it("keeps dimensions and presentation attributes", () => {
    const svg = prepareSvg(SVG_EXAMPLE);
    expect(svg.width).toBe(400);
    expect(svg.height).toBe(400);
    expect(svg.source).toContain("#2563EB");
    expect(svgComponent(svg.source)).toContain("{...props}");
    expect(svgComponent(svg.source, true)).toContain('from "react-native-svg"');
  });
  it("removes active content, external references and CSS", () => {
    const svg = prepareSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><foreignObject><div>bad</div></foreignObject><image href="https://example.com/image"/><path style="fill:red" fill="url(https://example.com/x)" d="M0 0"/></svg>',
    );
    expect(svg.source).not.toMatch(
      /onload|script|foreignObject|https:\/\/example|style=/,
    );
  });
  it("produces safe JSX strings and camelCase attributes", () => {
    const svg = prepareSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><path stroke-width="2" d="M0 0"/><text>{danger}</text></svg>',
    );
    expect(svgComponent(svg.source)).toContain('strokeWidth={"2"}');
    expect(svgComponent(svg.source)).toContain('{"{danger}"}');
  });
  it("rejects invalid XML and reports unsupported React Native elements", () => {
    expect(() => prepareSvg("<html/>")).toThrow();
    expect(() => prepareSvg("<svg>")).toThrow();
    expect(() => svgComponent("<svg><filter/></svg>", true)).toThrow(
      /React Native/,
    );
  });
});
