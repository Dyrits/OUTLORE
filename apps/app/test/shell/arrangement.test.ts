import { describe, expect, it } from "vitest";
import {
  type Arrangement,
  closePane,
  countAxisSpan,
  dropOnEdge,
  layoutOf,
  leafOf,
  maxColumns,
  maxPanes,
  maxRows,
  minPaneWidth,
  normalizeArrangement,
  openPane,
  paneIdsOf,
  pruneArrangement,
  resizeSplit,
  splitDown,
  touchRecency,
} from "../../src/shell/arrangement";

describe("splitting and managing a 4x2 arrangement tree", () => {
  it("opens panes to the right of their source and caps columns at 4", () => {
    let tree: Arrangement = leafOf("quest");
    tree = openPane(tree, "quest", "errand-1");
    tree = openPane(tree, "errand-1", "errand-2");
    tree = openPane(tree, "errand-2", "errand-3");
    expect(paneIdsOf(tree)).toEqual(["quest", "errand-1", "errand-2", "errand-3"]);
    expect(countAxisSpan(tree, "horizontal")).toBe(maxColumns);

    const capped = openPane(tree, "errand-3", "errand-4");
    expect(capped).toBe(tree);
    expect(paneIdsOf(capped)).toHaveLength(maxColumns);

    const duplicate = openPane(tree, "quest", "errand-1");
    expect(duplicate).toBe(tree);
  });

  it("splits down below a pane, caps rows at 2, and allows up to 8 panes total", () => {
    let tree: Arrangement = leafOf("col-1-top");
    tree = openPane(tree, "col-1-top", "col-2-top");
    tree = openPane(tree, "col-2-top", "col-3-top");
    tree = openPane(tree, "col-3-top", "col-4-top");

    tree = splitDown(tree, "col-1-top", "col-1-bot");
    tree = splitDown(tree, "col-2-top", "col-2-bot");
    tree = splitDown(tree, "col-3-top", "col-3-bot");
    tree = splitDown(tree, "col-4-top", "col-4-bot");

    expect(paneIdsOf(tree)).toHaveLength(maxPanes);
    expect(countAxisSpan(tree, "horizontal")).toBe(maxColumns);
    expect(countAxisSpan(tree, "vertical")).toBe(maxRows);

    const thirdRow = splitDown(tree, "col-1-bot", "col-1-third");
    expect(thirdRow).toBe(tree);

    const ninthPane = openPane(tree, "col-1-bot", "extra");
    expect(ninthPane).toBe(tree);
  });

  it("moves panes to any target edge, collapses empty splits, and respects 4x2 caps", () => {
    let tree: Arrangement = leafOf("alpha");
    tree = openPane(tree, "alpha", "beta");
    tree = openPane(tree, "beta", "gamma");

    const movedBelow = dropOnEdge(tree, "gamma", "alpha", "bottom");
    expect(countAxisSpan(movedBelow, "horizontal")).toBe(2);
    expect(countAxisSpan(movedBelow, "vertical")).toBe(2);
    expect(paneIdsOf(movedBelow)).toEqual(["alpha", "gamma", "beta"]);

    const movedLeft = dropOnEdge(movedBelow, "beta", "alpha", "left");
    expect(paneIdsOf(movedLeft)).toEqual(["beta", "alpha", "gamma"]);

    const movedTop = dropOnEdge(movedLeft, "beta", "gamma", "top");
    expect(movedTop).toBe(movedLeft);
  });

  it("collapses single-child splits when closing panes and returns null when empty", () => {
    let tree: Arrangement = leafOf("root");
    tree = openPane(tree, "root", "side");
    tree = splitDown(tree, "side", "bottom");

    const afterBottom = closePane(tree, "bottom");
    expect(afterBottom).not.toBeNull();
    if (afterBottom !== null) {
      expect(afterBottom._tag).toBe("Split");
      expect(paneIdsOf(afterBottom)).toEqual(["root", "side"]);
    }

    const afterSide = afterBottom !== null ? closePane(afterBottom, "side") : null;
    expect(afterSide).toEqual(leafOf("root"));

    const afterRoot = afterSide !== null ? closePane(afterSide, "root") : null;
    expect(afterRoot).toBeNull();
  });

  it("flattens same-axis splits and normalizes weights to sum to 1", () => {
    const raw: Arrangement = {
      _tag: "Split",
      axis: "horizontal",
      children: [
        {
          _tag: "Split",
          axis: "horizontal",
          children: [leafOf("first"), leafOf("second")],
          weights: [2, 2],
        },
        {
          _tag: "Split",
          axis: "vertical",
          children: [leafOf("third")],
          weights: [5],
        },
      ],
      weights: [3, 1],
    };

    const normalized = normalizeArrangement(raw);
    expect(normalized._tag).toBe("Split");
    if (normalized._tag === "Split") {
      expect(normalized.children).toEqual([leafOf("first"), leafOf("second"), leafOf("third")]);
      const sum = normalized.weights.reduce((acc, weight) => acc + weight, 0);
      expect(sum).toBeCloseTo(1, 6);
      expect(normalized.weights[0]).toBeCloseTo(0.375, 6);
      expect(normalized.weights[1]).toBeCloseTo(0.375, 6);
      expect(normalized.weights[2]).toBeCloseTo(0.25, 6);
    }
  });

  it("resizes split weights while clamping each adjacent child to at least 0.1", () => {
    let tree: Arrangement = leafOf("left");
    tree = openPane(tree, "left", "right");

    const clampedLow = resizeSplit(tree, [], 0, 0.02);
    expect(clampedLow._tag).toBe("Split");
    if (clampedLow._tag === "Split") {
      expect(clampedLow.weights[0]).toBeCloseTo(0.1, 6);
      expect(clampedLow.weights[1]).toBeCloseTo(0.9, 6);
    }

    const clampedHigh = resizeSplit(tree, [], 0, 0.98);
    if (clampedHigh._tag === "Split") {
      expect(clampedHigh.weights[0]).toBeCloseTo(0.9, 6);
      expect(clampedHigh.weights[1]).toBeCloseTo(0.1, 6);
    }
  });

  it("prunes missing panes while keeping the surviving split shape intact", () => {
    let tree: Arrangement = leafOf("quest");
    tree = openPane(tree, "quest", "errand-a");
    tree = splitDown(tree, "errand-a", "errand-b");
    tree = openPane(tree, "quest", "errand-deleted");

    const pruned = pruneArrangement(tree, ["quest", "errand-a", "errand-b"]);
    expect(pruned).not.toBeNull();
    if (pruned !== null) {
      expect(paneIdsOf(pruned)).toEqual(["quest", "errand-a", "errand-b"]);
      expect(countAxisSpan(pruned, "horizontal")).toBe(2);
      expect(countAxisSpan(pruned, "vertical")).toBe(2);
    }
    expect(pruneArrangement(tree, [])).toBeNull();
  });
});

describe("laying out panes with 380 px minimum width and LRU folding", () => {
  it("shows every column when the viewport fits at 380 px per pane", () => {
    let tree: Arrangement = leafOf("pane-1");
    tree = openPane(tree, "pane-1", "pane-2");
    tree = openPane(tree, "pane-2", "pane-3");
    tree = openPane(tree, "pane-3", "pane-4");

    const wide = layoutOf(tree, ["pane-1", "pane-2", "pane-3", "pane-4"], { height: 900, width: 1600 });
    expect(wide.folded).toEqual([]);
    expect(wide.slots).toHaveLength(4);
    for (const slot of wide.slots) {
      expect(slot.width).toBeGreaterThanOrEqual(minPaneWidth);
      expect(slot.height).toBe(900);
    }
  });

  it("folds least-recently-used panes on narrower viewports and enforces 380 px floor", () => {
    let tree: Arrangement = leafOf("pane-1");
    tree = openPane(tree, "pane-1", "pane-2");
    tree = openPane(tree, "pane-2", "pane-3");
    tree = openPane(tree, "pane-3", "pane-4");

    let recency: ReadonlyArray<string> = ["pane-1", "pane-2", "pane-3", "pane-4"];
    recency = touchRecency(recency, "pane-1");
    // Order from oldest to newest is now: pane-2, pane-3, pane-4, pane-1.

    const medium = layoutOf(tree, recency, { height: 800, width: 820 });
    expect(medium.folded).toEqual(["pane-2", "pane-3"]);
    expect(medium.slots.map((slot) => slot.paneId)).toEqual(["pane-1", "pane-4"]);
    for (const slot of medium.slots) {
      expect(slot.width).toBeGreaterThanOrEqual(minPaneWidth);
    }
    const totalWidth = medium.slots.reduce((sum, slot) => sum + slot.width, 0);
    expect(totalWidth).toBeCloseTo(820, 6);
  });

  it("clamps skewed split weights so no visible slot drops below 380 px", () => {
    let tree: Arrangement = leafOf("left");
    tree = openPane(tree, "left", "right");
    tree = resizeSplit(tree, [], 0, 0.1);

    const layout = layoutOf(tree, ["left", "right"], { height: 700, width: 800 });
    expect(layout.folded).toEqual([]);
    expect(layout.slots).toHaveLength(2);
    for (const slot of layout.slots) {
      expect(slot.width).toBeGreaterThanOrEqual(minPaneWidth);
    }
  });

  it("shows only the most-recent pane at full width when container is narrower than 380 px", () => {
    let tree: Arrangement = leafOf("first");
    tree = openPane(tree, "first", "second");
    const narrow = layoutOf(tree, ["first", "second"], { height: 640, width: 320 });
    expect(narrow.folded).toEqual(["first"]);
    expect(narrow.slots).toEqual([{ height: 640, paneId: "second", width: 320, x: 0, y: 0 }]);
  });
});
