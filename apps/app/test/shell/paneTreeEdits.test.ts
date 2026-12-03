import { describe, expect, it } from "vitest";
import { type Arrangement, leafOf, paneIdsOf, saveArrangement } from "../../src/shell/arrangement";
import { openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import { createMemoryArrangementStorage } from "../../src/shell/arrangement/arrangementStore";
import {
  canDropOnEdgeOf,
  canOpenBesideOf,
  equalizedStateOf,
  expandedStateOf,
  firstOpenedStateOf,
  firstStateOf,
  openedBesideStateOf,
  replacedStateOf,
} from "../../src/shell/arrangement/paneTreeEdits";
import type { PaneTreeState } from "../../src/shell/arrangement/paneTreeState";

const stateOf = (partial: Partial<PaneTreeState>): PaneTreeState => ({
  arrangement: null,
  explicitlyFolded: [],
  recency: [],
  ...partial,
});

describe("replacing a pane with a new errand", () => {
  it("puts the new pane in the place of its starter, keeping the shape and the weights", () => {
    const arrangement = openPane(openPane(leafOf("quest"), "quest", "starter"), "quest", "errand-open");
    const state = stateOf({ arrangement, recency: ["quest", "starter", "errand-open"] });

    const replaced = replacedStateOf(state, "starter", "errand-new");
    expect(paneIdsOf(replaced.arrangement ?? leafOf("none"))).toEqual(["quest", "errand-open", "errand-new"]);
    expect(replaced.recency.at(-1)).toBe("errand-new");
  });

  it("closes the starter and focuses the open pane when the errand is open already", () => {
    const arrangement = openPane(openPane(leafOf("quest"), "quest", "starter"), "starter", "errand-a");
    const state = stateOf({ arrangement, explicitlyFolded: ["quest"], recency: ["quest", "starter", "errand-a"] });

    const replaced = replacedStateOf(state, "starter", "errand-a");
    expect(paneIdsOf(replaced.arrangement ?? leafOf("none"))).toEqual(["quest", "errand-a"]);
    expect(replaced.explicitlyFolded).toEqual(["quest"]);
    expect(replaced.recency.at(-1)).toBe("errand-a");
  });

  it("leaves the state unchanged when the target pane is not in the tree", () => {
    const state = stateOf({ arrangement: leafOf("quest") });
    expect(replacedStateOf(state, "starter", "errand-a")).toBe(state);
  });
});

describe("sharing the room equally again", () => {
  it("gives every split equal weights while keeping the panes and the folds", () => {
    let arrangement: Arrangement = openPane(leafOf("quest"), "quest", "errand-a");
    arrangement = openPane(arrangement, "errand-a", "errand-b");
    const state = stateOf({ arrangement, explicitlyFolded: ["errand-b"], recency: ["quest", "errand-a", "errand-b"] });

    const equalized = equalizedStateOf(state);
    const split = equalized.arrangement;
    expect(split?._tag).toBe("Split");
    if (split?._tag === "Split") expect(split.weights).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(equalized.explicitlyFolded).toEqual(["errand-b"]);
  });

  it("keeps an empty state as it is", () => {
    const state = stateOf({});
    expect(equalizedStateOf(state)).toBe(state);
  });
});

describe("expanding one pane over the window", () => {
  it("folds every other pane to its notch and makes the pane the most recent one", () => {
    const arrangement = openPane(openPane(leafOf("quest"), "quest", "errand-a"), "errand-a", "errand-b");
    const state = stateOf({ arrangement, recency: ["quest", "errand-a", "errand-b"] });

    const expanded = expandedStateOf(state, "errand-a");
    expect(expanded.explicitlyFolded).toEqual(["quest", "errand-b"]);
    expect(expanded.recency.at(-1)).toBe("errand-a");
  });

  it("leaves a single pane as it is", () => {
    const state = stateOf({ arrangement: leafOf("quest") });
    expect(expandedStateOf(state, "quest")).toBe(state);
  });
});

describe("the first state of a quest", () => {
  it("opens the first pane alone with no pane kept open", () => {
    expect(firstStateOf("quest", null)).toEqual({
      arrangement: leafOf("quest"),
      explicitlyFolded: [],
      recency: ["quest"],
    });
  });

  it("opens the first pane right of the pane kept open, which counts as the older one", () => {
    const beside = firstStateOf("quest", "channel");
    expect(paneIdsOf(beside.arrangement ?? leafOf("none"))).toEqual(["channel", "quest"]);
    expect(beside.recency).toEqual(["channel", "quest"]);
  });

  it("opens the first pane alone when the pane kept open is the first pane itself", () => {
    expect(firstStateOf("quest", "quest").arrangement).toEqual(leafOf("quest"));
  });
});

describe("the state a quest opens with", () => {
  const savedOf = (arrangement: Arrangement) =>
    saveArrangement(
      "host",
      "quest",
      { arrangement, folded: [], recency: ["quest"] },
      createMemoryArrangementStorage(),
      50,
    );

  it("restores the saved arrangement as it was left", () => {
    const opened = firstOpenedStateOf(savedOf(openPane(leafOf("quest"), "quest", "errand-a")), "quest", null);
    expect(paneIdsOf(opened.arrangement ?? leafOf("none"))).toEqual(["quest", "errand-a"]);
  });

  it("adds the pane kept open left of a saved arrangement that lacks it, with a column of its own", () => {
    const opened = firstOpenedStateOf(savedOf(openPane(leafOf("quest"), "quest", "errand-a")), "quest", "channel");
    expect(paneIdsOf(opened.arrangement ?? leafOf("none"))).toEqual(["channel", "quest", "errand-a"]);
  });

  it("leaves a saved arrangement of four columns as it is", () => {
    const wide = openPane(openPane(openPane(leafOf("quest"), "quest", "a"), "a", "b"), "b", "c");
    const opened = firstOpenedStateOf(savedOf(wide), "quest", "channel");
    expect(paneIdsOf(opened.arrangement ?? leafOf("none"))).toEqual(["quest", "a", "b", "c"]);
  });

  it("opens empty when nothing is saved and the first pane is not known yet", () => {
    expect(firstOpenedStateOf(null, null, null)).toEqual({ arrangement: null, explicitlyFolded: [], recency: [] });
  });
});

describe("offering a split from the pane menu", () => {
  it("allows dropping a new pane beside a free source and refuses it at the 4-column limit", () => {
    let tree: Arrangement = leafOf("quest");
    tree = openPane(tree, "quest", "col-2");
    tree = openPane(tree, "col-2", "col-3");
    tree = openPane(tree, "col-3", "col-4");

    expect(canDropOnEdgeOf(tree, "starter", "col-2", "right")).toBe(false);
    expect(canDropOnEdgeOf(tree, "starter", "col-2", "bottom")).toBe(true);
    expect(canDropOnEdgeOf(tree, "starter", "quest", "left")).toBe(false);
    expect(canDropOnEdgeOf(leafOf("quest"), "starter", "quest", "right")).toBe(true);
  });

  it("allows moving an open pane where the 4x2 shape survives", () => {
    let tree: Arrangement = leafOf("quest");
    tree = openPane(tree, "quest", "errand-a");
    tree = openPane(tree, "errand-a", "errand-b");

    expect(canDropOnEdgeOf(tree, "errand-b", "quest", "left")).toBe(true);
    expect(canDropOnEdgeOf(tree, "errand-b", "quest", "bottom")).toBe(true);
  });

  it("refuses everything when no tree is open", () => {
    expect(canDropOnEdgeOf(null, "starter", "quest", "right")).toBe(false);
  });
});

describe("bringing the channel back beside the panes", () => {
  it("stands it left of both rows, as the pane in use", () => {
    const rows = splitDown(leafOf("quest"), "quest", "errand-a");
    const opened = openedBesideStateOf(stateOf({ arrangement: rows, recency: ["errand-a", "quest"] }), "channel");
    expect(opened.arrangement).toMatchObject({
      _tag: "Split",
      axis: "horizontal",
      children: [leafOf("channel"), rows],
    });
    expect(opened.recency.at(-1)).toBe("channel");
  });

  it("leaves a tree of four columns as it is", () => {
    const wide = openPane(openPane(openPane(leafOf("quest"), "quest", "a"), "a", "b"), "b", "c");
    const state = stateOf({ arrangement: wide });
    expect(openedBesideStateOf(state, "channel")).toBe(state);
    expect(canOpenBesideOf(wide, "channel")).toBe(false);
    expect(canOpenBesideOf(leafOf("quest"), "channel")).toBe(true);
  });
});
