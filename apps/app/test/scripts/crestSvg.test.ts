import { describe, expect, it } from "vitest";
import { CrestSvgError, cleanCrestSvg, crestSvgPartsOf } from "../../scripts/crestSvg";

// Hand-written samples: no artwork of the owner's set is in the repository (decision record 0035).
const sample = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Sample">
  <!-- a comment -->
  <title>Sample</title>
  <defs>
    <linearGradient id="fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#112233"/><stop offset="1" stop-color="#445566"/></linearGradient>
    <filter id="outer"><feGaussianBlur stdDeviation="2"/></filter>
    <clipPath id="clip"><circle cx="50" cy="50" r="40"/></clipPath>
  </defs>
  <g filter="url(#outer)"><circle cx="50" cy="54" r="40" fill="#000"/></g>
  <g clip-path="url(#clip)"><path d="M0 0L100 100" fill="url(#fill)"/></g>
</svg>`;

const failureOf = (svg: string): string => {
  try {
    cleanCrestSvg(svg, 7);
  } catch (error) {
    if (error instanceof CrestSvgError) return error.message;
    throw error;
  }
  return "";
};

describe("cleaning a Crest's SVG", () => {
  it("keeps the art", () => {
    expect(cleanCrestSvg(sample, 7)).toContain('<path d="M0 0L100 100" fill="url(#c7-fill)"/>');
  });

  it("removes the title", () => {
    expect(cleanCrestSvg(sample, 7)).not.toContain("<title");
  });

  it("removes the accessible name and role", () => {
    const cleaned = cleanCrestSvg(sample, 7);
    expect(cleaned).not.toContain("aria-label");
    expect(cleaned).not.toContain("role=");
  });

  it("removes the blur shadow group and its filter", () => {
    const cleaned = cleanCrestSvg(sample, 7);
    expect(cleaned).not.toContain("<filter");
    expect(cleaned).not.toContain("feGaussianBlur");
    expect(cleaned).not.toContain('cy="54"');
  });

  it("removes the shadow group however its reference is quoted or spaced", () => {
    const spaced = sample.replace('filter="url(#outer)"', "filter=\"url( '#outer' )\"");
    expect(cleanCrestSvg(spaced, 7)).not.toContain('cy="54"');
  });

  it("leaves no blank between tags", () => {
    expect(cleanCrestSvg(sample, 7)).not.toMatch(/>\s+</);
  });

  it("prefixes every id with the Crest's number", () => {
    const cleaned = cleanCrestSvg(sample, 42);
    expect(cleaned).toContain('id="c42-fill"');
    expect(cleaned).toContain('id="c42-clip"');
    expect(cleaned).not.toContain('id="fill"');
  });

  it("prefixes every reference to an id, even a quoted one", () => {
    const quoted = sample.replace('clip-path="url(#clip)"', "clip-path=\"url('#clip')\"");
    expect(cleanCrestSvg(quoted, 42)).toContain('clip-path="url(#c42-clip)"');
  });

  it("keeps two Crests that share an id apart", () => {
    expect(cleanCrestSvg(sample, 1)).toContain('id="c1-fill"');
    expect(cleanCrestSvg(sample, 2)).toContain('id="c2-fill"');
  });
});

describe("refusing an SVG", () => {
  it("refuses an element outside the allow list, naming it", () => {
    expect(failureOf("<svg><script>alert(1)</script></svg>")).toContain("<script>");
    expect(failureOf("<svg><foreignObject/></svg>")).toContain("<foreignObject>");
    expect(failureOf("<svg><use/></svg>")).toContain("<use>");
  });

  it("refuses an event attribute in any letter case", () => {
    expect(failureOf('<svg><g onload="x()"/></svg>')).toContain("onload");
    expect(failureOf('<svg><g onClick="x()"/></svg>')).toContain("onClick");
  });

  it("refuses a link attribute in any letter case", () => {
    expect(failureOf('<svg><path href="#a"/></svg>')).toContain("href");
    expect(failureOf('<svg><path xlink:href="https://example.com/a.svg"/></svg>')).toContain("xlink:href");
    expect(failureOf('<svg><path HREF="#a"/></svg>')).toContain("HREF");
  });

  it("refuses a style, a base address and a namespace declaration beyond the default one", () => {
    expect(failureOf('<svg><rect style="fill:red"/></svg>')).toContain("style");
    expect(failureOf('<svg xml:base="https://example.com/"/>')).toContain("xml:base");
    expect(failureOf('<svg xmlns:x="https://example.com/"/>')).toContain("xmlns:x");
  });

  it("refuses a url that is not a local id, in any letter case", () => {
    expect(failureOf('<svg><rect fill="url(https://example.com/a.svg#x)"/></svg>')).toContain("local id");
    expect(failureOf('<svg><rect fill="URL(https://example.com/a.svg#x)"/></svg>')).toContain("local id");
    expect(failureOf('<svg><rect fill="url(data:image/png;base64,AAAA)"/></svg>')).toContain("local id");
  });

  it("refuses a url that is never closed", () => {
    expect(failureOf('<svg><rect fill="url(https://example.com/x"/></svg>')).toContain("local id");
    expect(failureOf('<svg><rect fill="url("/></svg>')).toContain("local id");
  });

  it("refuses a url that is never closed even when it names a declared id", () => {
    expect(failureOf('<svg><defs><linearGradient id="fill"/></defs><rect fill="url(#fill"/></svg>')).toContain(
      "local id",
    );
  });

  it("refuses a value that spells a url with an entity or an escape", () => {
    expect(failureOf('<svg><rect fill="&#117;rl(https://example.com/x)"/></svg>')).toContain("entity");
    expect(failureOf('<svg><rect fill="\\75 rl(https://example.com/x)"/></svg>')).toContain("escape");
  });

  it("refuses a reference to an id the file does not declare", () => {
    expect(failureOf('<svg><rect fill="url(#missing)"/></svg>')).toContain("missing");
  });

  it("refuses a reference to an id the cleaning removed", () => {
    const dangling =
      '<svg><defs><linearGradient id="a"/></defs><g filter="url(#outer)"><rect id="outer" fill="url(#a)"/></g><rect fill="url(#outer)"/></svg>';
    expect(failureOf(dangling)).toContain("outer");
  });

  it("refuses an id declared twice", () => {
    expect(failureOf('<svg><rect id="a"/><rect id="a"/></svg>')).toContain("declared twice");
  });

  it("refuses a DOCTYPE", () => {
    expect(failureOf("<!DOCTYPE svg><svg/>")).toContain("<!");
  });

  it("refuses text between elements", () => {
    expect(failureOf("<svg>hello</svg>")).toContain("text");
  });

  it("refuses an element that closes nothing", () => {
    expect(failureOf("<svg><g></svg>")).toContain("closes nothing");
  });

  it("refuses an element that is never closed", () => {
    expect(failureOf("<svg><g>")).toContain("never closed");
  });

  it("refuses a file that is not one svg element", () => {
    expect(failureOf("<g/>")).toContain("one svg element");
    expect(failureOf("<svg/><svg/>")).toContain("one svg element");
  });
});

describe("reading the parts of a cleaned Crest", () => {
  it("lists its elements and ids", () => {
    const { elements, ids } = crestSvgPartsOf(cleanCrestSvg(sample, 7));
    expect(new Set(elements)).toEqual(
      new Set(["svg", "defs", "linearGradient", "stop", "clipPath", "circle", "g", "path"]),
    );
    expect(ids).toEqual(["c7-fill", "c7-clip"]);
  });

  it("refuses what the import refuses", () => {
    expect(() => crestSvgPartsOf("<svg><script/></svg>")).toThrow(CrestSvgError);
    expect(() => crestSvgPartsOf('<svg><path id="a"/><path id="a"/></svg>')).toThrow("declared twice");
    expect(() => crestSvgPartsOf('<svg><path fill="url(#elsewhere)"/></svg>')).toThrow("does not declare");
  });
});
