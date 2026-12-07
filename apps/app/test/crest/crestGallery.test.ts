import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CrestGallery } from "../../src/crest/crestGallery";
import { crestMatchesOf, noCrestMessage, shuffledCrestOf } from "../../src/crest/crestSearch";
import { ThemeProvider } from "../../src/foundation/themeContext";

// Hand-written entries: the gallery holds no artwork, so a test needs none of the owner's set.
const entries = [
  { family: "Beasts", name: "Gilded Stag", number: 1, shape: "Shield", symbol: "Stag" },
  { family: "Beasts", name: "Night Wolf", number: 2, shape: "Round", symbol: "Wolf" },
  { family: "Stars", name: "Morning Star", number: 3, shape: "Shield", symbol: "Star" },
];

describe("searching the Crests", () => {
  it("keeps every Crest for an empty or blank query", () => {
    expect(crestMatchesOf(entries, "")).toEqual(entries);
    expect(crestMatchesOf(entries, "   ")).toEqual(entries);
  });

  it("matches a name, a family or a symbol, ignoring case", () => {
    expect(crestMatchesOf(entries, "GILDED").map((entry) => entry.number)).toEqual([1]);
    expect(crestMatchesOf(entries, "beasts").map((entry) => entry.number)).toEqual([1, 2]);
    expect(crestMatchesOf(entries, "wolf").map((entry) => entry.number)).toEqual([2]);
  });

  it("needs every word of the query to match some field", () => {
    expect(crestMatchesOf(entries, "beasts night").map((entry) => entry.number)).toEqual([2]);
    expect(crestMatchesOf(entries, "beasts star")).toEqual([]);
  });

  it("does not search the shape", () => {
    expect(crestMatchesOf(entries, "round")).toEqual([]);
  });
});

describe("shuffling among the matches", () => {
  it("picks another Crest than the current one", () => {
    expect(shuffledCrestOf(entries, 1, () => 0)).toBe(2);
    expect(shuffledCrestOf(entries, 1, () => 0.99)).toBe(3);
  });

  it("picks only among the matches it is given", () => {
    expect(shuffledCrestOf(crestMatchesOf(entries, "beasts"), 1, () => 0.99)).toBe(2);
  });

  it("picks nothing when the current Crest is the only match or none match", () => {
    expect(shuffledCrestOf([entries[0] as (typeof entries)[number]], 1)).toBeNull();
    expect(shuffledCrestOf([], 1)).toBeNull();
  });
});

const render = (element: ReactElement): string =>
  renderToStaticMarkup(
    createElement(ThemeProvider, { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } }, element),
  );

const gallery = (selected: number): string =>
  render(
    createElement(CrestGallery, {
      entries,
      onSelect: () => undefined,
      renderCrest: (entry): ReactNode => createElement("span", { "data-crest": entry.number }),
      selected,
    }),
  );

describe("the Crest gallery", () => {
  it("shows a button named after each Crest", () => {
    const markup = gallery(1);
    for (const entry of entries) expect(markup).toContain(`aria-label="${entry.name}"`);
  });

  it("marks only the selected Crest for screen readers", () => {
    const markup = gallery(2);
    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(markup).toMatch(
      /aria-label="Night Wolf"[^>]*aria-checked="true"|aria-checked="true"[^>]*aria-label="Night Wolf"/,
    );
  });

  it("draws each Crest with the given renderer", () => {
    expect(gallery(1)).toContain('data-crest="3"');
  });

  it("offers a labelled search field and Shuffle", () => {
    const markup = gallery(1);
    expect(markup).toContain('aria-label="Search the Crests"');
    expect(markup).toContain("Shuffle");
  });

  it("says no Crest matches when there are no entries", () => {
    const markup = render(
      createElement(CrestGallery, { entries: [], onSelect: () => undefined, renderCrest: () => null, selected: 1 }),
    );
    expect(markup).toContain(noCrestMessage);
  });
});
