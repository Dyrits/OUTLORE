import { describe, expect, it } from "vitest";
import {
  CrestSvgError,
  cleanCrestSvg,
  crestArtModuleOf,
  crestIndexModuleOf,
  manifestEntriesOf,
} from "../../scripts/crestSvg";

// Hand-written samples: no artwork of the owner's set is in the repository (decision record 0035).
const sample = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Sample">
  <!-- a comment -->
  <title>Sample</title>
  <defs>
    <linearGradient id="fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#112233"/><stop offset="1" stop-color="#445566"/></linearGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="2"/></filter>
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
  it("keeps the art and removes the title, the names, the blur shadow and the blanks between tags", () => {
    const cleaned = cleanCrestSvg(sample.replace('<filter id="blur">', '<filter id="outer">'), 7);
    expect(cleaned).not.toContain("<title");
    expect(cleaned).not.toContain("aria-label");
    expect(cleaned).not.toContain("role=");
    expect(cleaned).not.toContain("<filter");
    expect(cleaned).not.toContain("feGaussianBlur");
    expect(cleaned).not.toContain('cy="54"');
    expect(cleaned).not.toMatch(/>\s+</);
    expect(cleaned).toContain('<path d="M0 0L100 100" fill="url(#c7-fill)"/>');
  });

  it("prefixes every id and every reference to one with the Crest's number", () => {
    const cleaned = cleanCrestSvg(sample.replace('<filter id="blur">', '<filter id="outer">'), 42);
    expect(cleaned).toContain('id="c42-fill"');
    expect(cleaned).toContain('id="c42-clip"');
    expect(cleaned).toContain('clip-path="url(#c42-clip)"');
    expect(cleaned).not.toContain('id="fill"');
  });

  it("keeps two Crests that share an id apart", () => {
    const first = cleanCrestSvg(sample.replace('<filter id="blur">', '<filter id="outer">'), 1);
    const second = cleanCrestSvg(sample.replace('<filter id="blur">', '<filter id="outer">'), 2);
    expect(first).toContain('id="c1-fill"');
    expect(second).toContain('id="c2-fill"');
  });

  it("refuses an element outside the allow list, naming it", () => {
    expect(failureOf("<svg><script>alert(1)</script></svg>")).toContain("<script>");
    expect(failureOf("<svg><foreignObject/></svg>")).toContain("<foreignObject>");
    expect(failureOf("<svg><use/></svg>")).toContain("<use>");
  });

  it("refuses an event attribute", () => {
    expect(failureOf('<svg><g onload="x()"/></svg>')).toContain("onload");
    expect(failureOf('<svg><g onClick="x()"/></svg>')).toContain("onClick");
  });

  it("refuses a link attribute", () => {
    expect(failureOf('<svg><path href="#a"/></svg>')).toContain("href");
    expect(failureOf('<svg><path xlink:href="https://example.com/a.svg"/></svg>')).toContain("xlink:href");
  });

  it("refuses a url that is not a local id", () => {
    expect(failureOf('<svg><rect fill="url(https://example.com/a.svg#x)"/></svg>')).toContain("local id");
    expect(failureOf('<svg><rect style="fill:url(data:image/png;base64,AAAA)"/></svg>')).toContain("local id");
  });

  it("refuses a reference to an id the file does not declare", () => {
    expect(failureOf('<svg><rect fill="url(#missing)"/></svg>')).toContain("missing");
  });

  it("refuses a reference to an id the cleaning removed", () => {
    expect(
      failureOf(
        '<svg><defs><linearGradient id="a"/></defs><g filter="url(#outer)"><rect id="outer" fill="url(#a)"/></g><rect fill="url(#outer)"/></svg>',
      ),
    ).toContain("outer");
  });

  it("refuses markup it does not read and text between elements", () => {
    expect(failureOf("<!DOCTYPE svg><svg/>")).toContain("<!");
    expect(failureOf("<svg>hello</svg>")).toContain("text");
    expect(failureOf("<svg><g></svg>")).toContain("closes nothing");
    expect(failureOf("<g/>")).toContain("no svg element");
  });
});

describe("reading a manifest", () => {
  const entry = { family: "Beasts", id: 3, name: "Gilded Stag", shape: "Shield", svg: "svg/003.svg", symbol: "Stag" };

  it("reads a list of entries, or the same list under crests", () => {
    expect(manifestEntriesOf([entry])).toEqual([
      { family: "Beasts", name: "Gilded Stag", number: 3, shape: "Shield", svg: "svg/003.svg", symbol: "Stag" },
    ]);
    expect(manifestEntriesOf({ crests: [{ ...entry, id: "003" }] })[0]?.number).toBe(3);
  });

  it("refuses an entry without a whole positive id, a text field, or with a repeated number", () => {
    expect(() => manifestEntriesOf([{ ...entry, id: 0 }])).toThrow("manifest entry 1");
    expect(() => manifestEntriesOf([{ ...entry, name: "" }])).toThrow("no name");
    expect(() => manifestEntriesOf([entry, entry])).toThrow("repeats the number 3");
    expect(() => manifestEntriesOf("nothing")).toThrow("not a list");
  });
});

describe("writing the generated modules", () => {
  it("writes the art by number in ascending order", () => {
    const text = crestArtModuleOf(
      new Map([
        [2, "<svg>b</svg>"],
        [1, '<svg a="1"/>'],
      ]),
    );
    expect(text.indexOf("  1:")).toBeLessThan(text.indexOf("  2:"));
    expect(text).toContain("export const crestArt: Readonly<Record<number, string>>");
    expect(text).toContain('1: "<svg a=\\"1\\"/>"');
  });

  it("writes the index with every field of each Crest", () => {
    const text = crestIndexModuleOf([
      { family: "Beasts", name: "Gilded Stag", number: 3, shape: "Shield", symbol: "Stag" },
    ]);
    expect(text).toContain('{ family: "Beasts", name: "Gilded Stag", number: 3, shape: "Shield", symbol: "Stag" }');
  });
});
