import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { chooseIslands } from "../../src/foundation/islands";
import { ThemeProvider } from "../../src/foundation/theme";
import { type Arrangement, leafOf } from "../../src/shell/arrangement";
import { openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import { layoutWithDividersOf } from "../../src/shell/arrangement/arrangementLayout";
import { foldedNotchesOf } from "../../src/shell/arrangement/arrangementNotches";
import { PaneTreeHost } from "../../src/shell/paneTreeHost";

afterEach(() => {
  chooseIslands({ layout: "islands" });
});

describe("rendering PaneTreeHost slots, accessible dividers, and per-row edge notches", () => {
  it("renders visible slots, horizontal and vertical separators with ARIA attributes, and edge notches", () => {
    chooseIslands({ layout: "flat" });
    let tree: Arrangement = leafOf("quest");
    tree = openPane(tree, "quest", "errand-top");
    tree = splitDown(tree, "errand-top", "errand-bottom");
    tree = openPane(tree, "errand-top", "errand-folded");

    const bounds = { height: 700, width: 900 };
    const layout = layoutWithDividersOf(
      tree,
      ["errand-folded", "quest", "errand-top", "errand-bottom"],
      bounds,
      380,
      new Set(["errand-folded"]),
    );
    const notches = foldedNotchesOf(tree, layout.slots, ["errand-folded"], bounds);

    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(PaneTreeHost, {
          dividers: layout.dividers,
          folded: ["errand-folded"],
          labelOfPane: (paneId) => `Pane ${paneId}`,
          notches,
          onResize: () => {},
          onReveal: () => {},
          renderPane: (paneId) => createElement(Text, null, `Content ${paneId}`),
          slots: layout.slots,
        }),
      ),
    );

    expect(markup).toContain("Content quest");
    expect(markup).toContain("Content errand-top");
    expect(markup).toContain("Content errand-bottom");
    expect(markup).not.toContain("Content errand-folded");

    // Dividers expose separator role, orientation, range values, and keyboard focusability.
    expect(markup).toContain('role="separator"');
    expect(markup).toContain('aria-label="Resize pane columns"');
    expect(markup).toContain('aria-label="Resize pane rows"');
    expect(markup).toContain('aria-orientation="vertical"');
    expect(markup).toContain('aria-orientation="horizontal"');
    expect(markup).toContain('aria-valuemin="0"');
    expect(markup).toContain('aria-valuemax="100"');
    expect(markup).toContain('aria-valuenow="50"');
    expect(markup).toContain('tabindex="0"');

    // Folded panes render as PaneNotches edge controls (not a bottom pill strip).
    expect(markup).toContain('aria-label="Open Pane errand-folded"');
    expect(markup).not.toContain("Reveal Pane errand-folded");
  });

  it("renders slots and notches inside the Islands layout without error", () => {
    chooseIslands({ layout: "islands" });
    const tree = openPane(leafOf("quest"), "quest", "errand");
    const bounds = { height: 600, width: 900 };
    const layout = layoutWithDividersOf(tree, ["quest", "errand"], bounds, 380);

    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(PaneTreeHost, {
          dividers: layout.dividers,
          folded: layout.folded,
          onResize: () => {},
          renderPane: (paneId) => createElement(Text, null, `Island ${paneId}`),
          slots: layout.slots,
        }),
      ),
    );

    expect(markup).toContain("Island quest");
    expect(markup).toContain("Island errand");
  });
});
