import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { crestArtOf, crestDataAddressOf, crestInitialOf } from "../../src/crest/crestArtRules";
import { CrestArtView } from "../../src/crest/crestArtView";
import { CrestDrawing } from "../../src/crest/crestDrawing";
import { ThemeProvider } from "../../src/foundation/themeContext";

// A hand-written Crest: the owner's set is not needed to test the drawing.
const fakeSvg = '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" fill="#a03" r="4"/></svg>';
const fakeArt: Readonly<Record<number, string>> = { 7: fakeSvg };
// A number no set holds, so the view draws the initial whatever the generated art contains.
const missingNumber = 987_654;

const render = (element: ReactElement): string =>
  renderToStaticMarkup(
    createElement(ThemeProvider, { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } }, element),
  );

describe("finding a Crest's art", () => {
  it("finds the art of a number the set holds", () => {
    expect(crestArtOf(7, fakeArt)).toBe(fakeSvg);
  });

  it("finds nothing for a number the set does not hold", () => {
    expect(crestArtOf(8, fakeArt)).toBeNull();
  });

  it("finds nothing for an inherited name", () => {
    expect(crestArtOf(Number("constructor"), fakeArt)).toBeNull();
  });
});

describe("naming a Crest by its initial", () => {
  it("takes the first letter of the name in capitals", () => {
    expect(crestInitialOf("iskios")).toBe("I");
  });

  it("skips leading blanks", () => {
    expect(crestInitialOf("  work")).toBe("W");
  });

  it("keeps a character outside the basic plane whole", () => {
    expect(crestInitialOf("🜲 Alchemy")).toBe("🜲");
  });

  it("falls back to a question mark for a blank name", () => {
    expect(crestInitialOf("   ")).toBe("?");
  });
});

describe("addressing a Crest's art as an image", () => {
  it("encodes the SVG as a data address", () => {
    expect(crestDataAddressOf('<svg a="#1"/>')).toBe("data:image/svg+xml;charset=utf-8,%3Csvg%20a%3D%22%231%22%2F%3E");
  });
});

describe("drawing a Crest", () => {
  it("draws the art as an image from its data address", () => {
    const markup = render(createElement(CrestDrawing, { name: "Iskios", size: 24, svg: fakeSvg }));
    expect(markup).toContain(crestDataAddressOf(fakeSvg).replaceAll("&", "&amp;"));
    expect(markup).not.toContain(">I<");
  });

  it("draws a circle with the initial when there is no art", () => {
    const markup = render(createElement(CrestDrawing, { name: "work", size: 24, svg: null }));
    expect(markup).toContain(">W<");
    expect(markup).not.toContain("data:image/svg+xml");
  });

  it("rings the Crest with a thin border", () => {
    const markup = render(createElement(CrestDrawing, { name: "Iskios", size: 24, svg: fakeSvg }));
    expect(markup).toContain("r-borderWidth-");
    expect(markup).toContain("r-borderColor-");
  });

  it("rings the active Crest in another color than an inactive one", () => {
    const borderColorOf = (isActive: boolean) =>
      render(createElement(CrestDrawing, { isActive, name: "Iskios", size: 24, svg: fakeSvg })).match(
        /r-borderColor-\w+/,
      )?.[0];
    expect(borderColorOf(true)).toBeDefined();
    expect(borderColorOf(true)).not.toBe(borderColorOf(false));
  });

  it.each([
    ["art", fakeSvg],
    ["initial", null],
  ])("dims the %s of an unreachable Crest and keeps its ring whole", (_drawn, svg) => {
    const drawn = (isDimmed: boolean) =>
      render(createElement(CrestDrawing, { isActive: true, isDimmed, name: "Iskios", size: 24, svg }));
    // The ring is the first element drawn, and the art or the initial lies inside it.
    const ringClassesOf = (markup: string) => /^<div class="([^"]*)"/.exec(markup)?.[1];
    expect(drawn(false)).not.toContain("r-opacity-");
    expect(ringClassesOf(drawn(true))).toBe(ringClassesOf(drawn(false)));
    expect(drawn(true)).toContain("r-opacity-");
  });
});

describe("drawing a Crest by its number", () => {
  it("draws the Realm's initial for a number the app does not hold", () => {
    const markup = render(createElement(CrestArtView, { name: "Tide", number: missingNumber, size: 24 }));
    expect(markup).toContain(">T<");
    expect(markup).not.toContain("data:image/svg+xml");
  });
});
