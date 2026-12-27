import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { crestIndex } from "../../src/crest/art/crestIndex.generated";
import { CrestGallery } from "../../src/crest/crestGallery";
import {
  crestGalleryNoticeOf,
  crestMatchesOf,
  crestsLedBy,
  noCrestMessage,
  noCrestSetMessage,
  shuffledCrestOf,
} from "../../src/crest/crestSearch";
import { CrestSetGallery, renderCrestArt } from "../../src/crest/crestSetGallery";
import { ThemeProvider } from "../../src/foundation/themeContext";

// Hand-written entries: the gallery holds no artwork, so a test needs none of the owner's set.
const entries = [
  { family: "Beasts", name: "Gilded Stag", number: 1, shape: "Shield", symbol: "Stag" },
  { family: "Beasts", name: "Night Wolf", number: 2, shape: "Round", symbol: "Wolf" },
  { family: "Stars", name: "Morning Star", number: 3, shape: "Shield", symbol: "Star" },
];

const stag = entries[0] ?? { family: "", name: "", number: 0, shape: "", symbol: "" };
const numbersOf = (found: ReadonlyArray<{ readonly number: number }>): ReadonlyArray<number> =>
  found.map((entry) => entry.number);

describe("searching the Crests", () => {
  it("keeps every Crest for an empty query", () => {
    expect(crestMatchesOf(entries, "")).toEqual(entries);
  });

  it("keeps every Crest for a blank query", () => {
    expect(crestMatchesOf(entries, "   ")).toEqual(entries);
  });

  it("matches a name, ignoring case", () => {
    expect(numbersOf(crestMatchesOf(entries, "GILDED"))).toEqual([1]);
  });

  it("matches a family", () => {
    expect(numbersOf(crestMatchesOf(entries, "beasts"))).toEqual([1, 2]);
  });

  it("matches a symbol", () => {
    expect(numbersOf(crestMatchesOf(entries, "wolf"))).toEqual([2]);
  });

  it("needs every word of the query to match some field", () => {
    expect(numbersOf(crestMatchesOf(entries, "beasts night"))).toEqual([2]);
    expect(crestMatchesOf(entries, "beasts star")).toEqual([]);
  });

  it("does not search the shape", () => {
    expect(crestMatchesOf(entries, "round")).toEqual([]);
  });
});

describe("leading a short grid with one Crest", () => {
  it("moves it to the front and keeps the others in order", () => {
    expect(numbersOf(crestsLedBy(entries, 3))).toEqual([3, 1, 2]);
  });

  it("leaves the matches alone when it is not among them", () => {
    expect(crestsLedBy(entries, 9)).toEqual(entries);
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

  it("picks nothing when the current Crest is the only match", () => {
    expect(shuffledCrestOf([stag], 1)).toBeNull();
  });

  it("picks nothing when no Crest matches", () => {
    expect(shuffledCrestOf([], 1)).toBeNull();
  });
});

const render = (element: ReactElement): string =>
  renderToStaticMarkup(
    createElement(ThemeProvider, { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } }, element),
  );

const renderGallery = (selected: number, shown: typeof entries = entries): string =>
  render(
    createElement(CrestGallery, {
      entries: shown,
      onSelect: () => void 0,
      renderCrest: (entry): ReactNode => createElement("span", { "data-crest": entry.number }),
      selected,
    }),
  );

describe("browsing the Crest gallery", () => {
  it("shows a button named after each Crest", () => {
    const markup = renderGallery(1);
    for (const entry of entries) expect(markup).toContain(`aria-label="${entry.name}"`);
    expect(markup.match(/<button/g)?.length).toBeGreaterThanOrEqual(entries.length);
  });

  it("marks only the selected Crest for screen readers", () => {
    const markup = renderGallery(2);
    expect(markup.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(markup).toMatch(
      /aria-label="Night Wolf"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*aria-label="Night Wolf"/,
    );
  });

  it("draws each Crest with the given renderer", () => {
    expect(renderGallery(1)).toContain('data-crest="3"');
  });

  it("labels its search field", () => {
    expect(renderGallery(1)).toContain('aria-label="Search the Crests"');
  });

  it("offers Shuffle", () => {
    expect(renderGallery(1)).toContain("Shuffle");
  });

  it("disables Shuffle when no other Crest could be picked", () => {
    expect(renderGallery(1, [stag])).toMatch(/<[^>]*disabled[^>]*>[^<]*(<[^>]*>)*Shuffle/);
    expect(renderGallery(1)).not.toMatch(/<[^>]*disabled[^>]*>[^<]*(<[^>]*>)*Shuffle/);
  });

  it("says no Crest matches a search that finds none", () => {
    expect(crestGalleryNoticeOf(entries, [])).toBe(noCrestMessage);
  });

  it("says the build holds no Crests when the set is empty", () => {
    expect(crestGalleryNoticeOf([], [])).toBe(noCrestSetMessage);
    const markup = renderGallery(6, []);
    expect(markup).toContain(noCrestSetMessage);
    expect(markup).not.toContain(noCrestMessage);
  });

  it("says nothing while some Crest matches", () => {
    expect(crestGalleryNoticeOf(entries, entries)).toBeNull();
  });

  it("disables Shuffle when the set is empty", () => {
    expect(renderGallery(6, [])).toMatch(/<[^>]*disabled[^>]*>[^<]*(<[^>]*>)*Shuffle/);
  });
});

// Numbers no set holds, so each cell draws its Crest's initial whatever art the app ships.
const unheldEntries = [
  { family: "Beasts", name: "Gilded Stag", number: 987_651, shape: "Shield", symbol: "Stag" },
  { family: "Stars", name: "Morning Star", number: 987_652, shape: "Shield", symbol: "Star" },
];

describe("binding the gallery to the Crests the app holds", () => {
  it("draws each cell with the Crest view, named after its Crest", () => {
    const markup = render(
      createElement(CrestGallery, {
        entries: unheldEntries,
        onSelect: () => void 0,
        renderCrest: renderCrestArt,
        selected: 987_651,
      }),
    );
    expect(markup).toContain('aria-label="Gilded Stag"');
    expect(markup).toContain(">G<");
    expect(markup).toContain(">M<");
  });

  it("shows the shipped set, or says it is empty", () => {
    const markup = render(createElement(CrestSetGallery, { onSelect: () => void 0, selected: 6 }));
    const [first] = crestIndex;
    if (first === undefined) expect(markup).toContain(noCrestSetMessage);
    else expect(markup).toContain(`aria-label="${first.name}"`);
  });
});

describe("the short gallery of a dialog", () => {
  const drawn = (isCompact: boolean) =>
    renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(CrestGallery, {
          entries,
          isCompact,
          onSelect: () => {},
          renderCrest: () => null,
          selected: 3,
        }),
      ),
    );

  it("starts with the Crest held, above the search", () => {
    const markup = drawn(true);
    for (const name of ["Morning Star", "Gilded Stag", "Night Wolf"]) expect(markup).toContain(`aria-label="${name}"`);
    expect(markup.indexOf('aria-label="Morning Star"')).toBeLessThan(markup.indexOf('aria-label="Gilded Stag"'));
    expect(markup.indexOf('aria-label="Night Wolf"')).toBeLessThan(markup.indexOf('aria-label="Search the Crests"'));
  });

  it("leaves the full gallery in its order, under the search", () => {
    const markup = drawn(false);
    expect(markup.indexOf('aria-label="Search the Crests"')).toBeLessThan(markup.indexOf('aria-label="Gilded Stag"'));
    expect(markup.indexOf('aria-label="Gilded Stag"')).toBeLessThan(markup.indexOf('aria-label="Morning Star"'));
  });
});
