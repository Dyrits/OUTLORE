import { describe, expect, it } from "vitest";
import { crestArtModuleOf, crestIndexModuleOf, manifestEntriesOf } from "../../scripts/crestModules";

const entry = { family: "Beasts", id: 3, name: "Gilded Stag", shape: "Shield", svg: "svg/003.svg", symbol: "Stag" };

describe("reading a manifest", () => {
  it("reads a list of entries", () => {
    expect(manifestEntriesOf([entry])).toEqual([
      { family: "Beasts", name: "Gilded Stag", number: 3, shape: "Shield", svg: "svg/003.svg", symbol: "Stag" },
    ]);
  });

  it("reads the same list under crests", () => {
    expect(manifestEntriesOf({ crests: [entry] })).toHaveLength(1);
  });

  it("reads an id written as digits", () => {
    expect(manifestEntriesOf([{ ...entry, id: "003" }])[0]?.number).toBe(3);
  });

  it("refuses an entry without a whole positive id", () => {
    expect(() => manifestEntriesOf([{ ...entry, id: 0 }])).toThrow("manifest entry 1");
    expect(() => manifestEntriesOf([{ ...entry, id: "x" }])).toThrow("manifest entry 1");
  });

  it("refuses an entry without a text field, naming it", () => {
    expect(() => manifestEntriesOf([{ ...entry, name: "" }])).toThrow("no name");
  });

  it("refuses a repeated number", () => {
    expect(() => manifestEntriesOf([entry, entry])).toThrow("repeats the number 3");
  });

  it("refuses a manifest that is not a list", () => {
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

  it("types the index with the shape the gallery searches", () => {
    expect(crestIndexModuleOf([])).toContain("ReadonlyArray<CrestSearchEntry>");
  });
});
