import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { chooseIslands } from "../../src/foundation/islands";
import { ThemeProvider } from "../../src/foundation/theme";
import { type NotchPart, PaneNotches } from "../../src/shell/paneStrip";

const notch: NotchPart = {
  id: "column-notch-channel",
  kind: "outpost",
  onReveal: () => {},
  state: null,
  title: "Harbor",
};

/** The markup of one notch on one edge of a column. */
const markupOf = (side: "left" | "right", props: Partial<Parameters<typeof PaneNotches>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(ThemeProvider, null, createElement(PaneNotches, { parts: [notch], side, ...props })),
  );

/** The inline style of the first notch in the markup. */
const notchStyleOf = (markup: string): string | undefined => /<button[^>]*style="([^"]*)"/.exec(markup)?.[1];

describe("drawing notches on a column's edges", () => {
  afterEach(() => {
    chooseIslands({ layout: "islands" });
  });

  it("draws notches on the column's edge when neither a gap nor straddling is given", () => {
    chooseIslands({ layout: "flat" });
    const left = markupOf("left");
    // On the edge itself, with corners only on the inner side.
    expect(left).not.toContain('style="left');
    expect(left).toContain("borderBottomRightRadius");
    expect(left).toContain("borderLeftWidth");
    const right = markupOf("right");
    expect(right).not.toContain('style="right');
    expect(right).toContain("borderBottomLeftRadius");
  });

  it("draws a straddling left notch across the line, half a notch and the gap into each column", () => {
    chooseIslands({ layout: "flat" });
    const straddling = markupOf("left", { gap: 10, isStraddling: true });
    expect(straddling).toContain('style="left:-18px"');
    // Across the line a notch is an island of its own, with corners on every side.
    expect(straddling).toContain("r-borderRadius-");
    expect(straddling).not.toContain("borderBottomRightRadius");
  });

  it("draws right notches off the edge by the gap", () => {
    chooseIslands({ layout: "flat" });
    expect(markupOf("right", { gap: 10 })).toContain('style="right:10px"');
  });

  it("takes the canvas between two islands as a straddling notch's background", () => {
    chooseIslands({ layout: "islands" });
    const onEdge = notchStyleOf(markupOf("left"));
    const acrossLine = notchStyleOf(markupOf("left", { gap: 10, isStraddling: true }));
    expect(onEdge).toBeDefined();
    expect(acrossLine).not.toBe(onEdge);
  });
});
