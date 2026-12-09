import { describe, expect, it } from "vitest";
import { crestSvgPartsOf } from "../../scripts/crestSvg";
import { crestArt } from "../../src/crest/art/crestArt.generated";
import { crestIndex } from "../../src/crest/art/crestIndex.generated";

// These run over the generated modules the app ships, so they check the owner's set as the import wrote it
// (decision record 0035).

/** The elements a shipped Crest may hold: the import's allow list without the title and the blur it removes. */
const shippedElements: ReadonlySet<string> = new Set([
  "svg",
  "defs",
  "linearGradient",
  "stop",
  "clipPath",
  "pattern",
  "g",
  "path",
  "polygon",
  "polyline",
  "rect",
  "circle",
  "ellipse",
  "line",
]);

const artEntries = Object.entries(crestArt).map(([key, svg]) => ({ number: Number(key), svg }));

describe("checking the shipped Crest set", () => {
  // Crest 6 is the one Iskios and every migrated Realm wear, so an empty or partial import must fail here.
  it("ships the owner's 500 Crests, Crest 6 among them", () => {
    expect(crestIndex).toHaveLength(500);
    expect(crestArt[6]).toContain("<svg");
  });

  it("numbers each Crest of the index once, as a positive whole number", () => {
    const numbers = crestIndex.map((entry) => entry.number);
    for (const number of numbers) expect(Number.isInteger(number) && number > 0, `Crest ${number}`).toBe(true);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it("holds art for exactly the Crests of the index", () => {
    const indexed = crestIndex.map((entry) => entry.number).toSorted((current, next) => current - next);
    const drawn = artEntries.map((entry) => entry.number).toSorted((current, next) => current - next);
    expect(drawn).toEqual(indexed);
  });

  it("parses every Crest with allowed elements only", () => {
    for (const { number, svg } of artEntries) {
      const { elements } = crestSvgPartsOf(svg);
      const refused = elements.filter((element) => !shippedElements.has(element));
      expect(refused, `Crest ${number}`).toEqual([]);
    }
  });

  it("gives every id of the set its Crest's prefix, once across the whole set", () => {
    const seen = new Set<string>();
    for (const { number, svg } of artEntries)
      for (const id of crestSvgPartsOf(svg).ids) {
        expect(id.startsWith(`c${number}-`), `Crest ${number} id ${id}`).toBe(true);
        expect(seen.has(id), `Crest ${number} repeats id ${id}`).toBe(false);
        seen.add(id);
      }
  });
});
