import { describe, expect, it } from "vitest";
import { type Arrangement, layoutOf, leafOf, paneIdsOf, pruneArrangement } from "../../src/shell/arrangement";
import {
  closePane,
  countAxisSpan,
  dropOnEdge,
  isValidArrangement,
  maxColumns,
  maxPanes,
  maxRows,
  minPaneWidth,
  normalizeArrangement,
  openPane,
  type SplitArrangement,
  splitDown,
} from "../../src/shell/arrangement/arrangement";
import { touchRecency } from "../../src/shell/arrangement/arrangementLayout";
import { panesByRecencyOf } from "../../src/shell/arrangement/arrangementOpening";
import { resizeSplit } from "../../src/shell/arrangement/arrangementResize";
import { requiredWidthOf } from "../../src/shell/arrangement/arrangementWidths";
import { createSeededRandom } from "../fixtures/seededRandom";

const split = (axis: "horizontal" | "vertical", children: Arrangement[], weights?: number[]): Arrangement => ({
  _tag: "Split",
  axis,
  children,
  weights: weights ?? children.map(() => 1 / children.length),
});

const expectPresent = <Value>(value: Value | null): Value => {
  expect(value).not.toBeNull();
  if (value === null) throw new Error("Expected a non-null arrangement");
  return value;
};

const expectSplit = (tree: Arrangement): SplitArrangement => {
  expect(tree._tag).toBe("Split");
  if (tree._tag !== "Split") throw new Error("Expected a Split arrangement");
  return tree;
};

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

  it("moves panes to left, right, top, and bottom edges and refuses moves past the 2-row cap", () => {
    let tree: Arrangement = leafOf("alpha");
    tree = openPane(tree, "alpha", "beta");
    tree = openPane(tree, "beta", "gamma");

    const movedBelow = dropOnEdge(tree, "gamma", "alpha", "bottom");
    expect(countAxisSpan(movedBelow, "horizontal")).toBe(2);
    expect(countAxisSpan(movedBelow, "vertical")).toBe(2);
    expect(paneIdsOf(movedBelow)).toEqual(["alpha", "gamma", "beta"]);

    const movedLeft = dropOnEdge(movedBelow, "beta", "alpha", "left");
    expect(paneIdsOf(movedLeft)).toEqual(["beta", "alpha", "gamma"]);

    const movedRight = dropOnEdge(movedLeft, "beta", "alpha", "right");
    expect(paneIdsOf(movedRight)).toEqual(["alpha", "beta", "gamma"]);

    const movedTop = dropOnEdge(tree, "gamma", "alpha", "top");
    expect(countAxisSpan(movedTop, "vertical")).toBe(2);
    expect(paneIdsOf(movedTop)).toEqual(["gamma", "alpha", "beta"]);

    const refusedThirdRow = dropOnEdge(movedLeft, "beta", "gamma", "top");
    expect(refusedThirdRow).toBe(movedLeft);
  });

  it("collapses single-child splits when closing panes and returns null when empty", () => {
    let tree: Arrangement = leafOf("root");
    tree = openPane(tree, "root", "side");
    tree = splitDown(tree, "side", "bottom");

    const afterBottom = expectPresent(closePane(tree, "bottom"));
    expect(afterBottom._tag).toBe("Split");
    expect(paneIdsOf(afterBottom)).toEqual(["root", "side"]);

    const afterSide = expectPresent(closePane(afterBottom, "side"));
    expect(afterSide).toEqual(leafOf("root"));

    const afterRoot = closePane(afterSide, "root");
    expect(afterRoot).toBeNull();
  });

  it("flattens same-axis splits and normalizes weights to sum to 1", () => {
    const raw: Arrangement = split(
      "horizontal",
      [split("horizontal", [leafOf("first"), leafOf("second")], [2, 2]), split("vertical", [leafOf("third")], [5])],
      [3, 1],
    );

    const normalized = expectSplit(normalizeArrangement(raw));
    expect(normalized.children).toEqual([leafOf("first"), leafOf("second"), leafOf("third")]);
    const sum = normalized.weights.reduce((total, weight) => total + weight, 0);
    expect(sum).toBeCloseTo(1, 6);
    expect(normalized.weights[0]).toBeCloseTo(0.375, 6);
    expect(normalized.weights[1]).toBeCloseTo(0.375, 6);
    expect(normalized.weights[2]).toBeCloseTo(0.25, 6);
  });

  it("resizes split weights while clamping each adjacent child to at least 0.1", () => {
    let tree: Arrangement = leafOf("left");
    tree = openPane(tree, "left", "right");

    const clampedLow = expectSplit(resizeSplit(tree, [], 0, 0.02));
    expect(clampedLow.weights[0]).toBeCloseTo(0.1, 6);
    expect(clampedLow.weights[1]).toBeCloseTo(0.9, 6);

    const clampedHigh = expectSplit(resizeSplit(tree, [], 0, 0.98));
    expect(clampedHigh.weights[0]).toBeCloseTo(0.9, 6);
    expect(clampedHigh.weights[1]).toBeCloseTo(0.1, 6);
  });

  it("prunes missing panes while keeping the surviving split shape intact", () => {
    let tree: Arrangement = leafOf("quest");
    tree = openPane(tree, "quest", "errand-a");
    tree = splitDown(tree, "errand-a", "errand-b");
    tree = openPane(tree, "quest", "errand-deleted");

    const pruned = expectPresent(pruneArrangement(tree, ["quest", "errand-a", "errand-b"]));
    expect(paneIdsOf(pruned)).toEqual(["quest", "errand-a", "errand-b"]);
    expect(countAxisSpan(pruned, "horizontal")).toBe(2);
    expect(countAxisSpan(pruned, "vertical")).toBe(2);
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

  it("keeps nested horizontal splits visible when subtree minimums fit and folds in global LRU order", () => {
    const nested = split("horizontal", [
      leafOf("L"),
      split("vertical", [split("horizontal", [leafOf("B"), leafOf("C")]), leafOf("D")]),
    ]);
    const recency = ["L", "D", "B", "C"];

    const at1500 = layoutOf(nested, recency, { height: 800, width: 1500 });
    expect(at1500.folded).toEqual([]);
    expect(at1500.slots.map((slot) => slot.paneId)).toEqual(["L", "B", "C", "D"]);
    for (const slot of at1500.slots) expect(slot.width).toBeGreaterThanOrEqual(minPaneWidth);

    const at1200 = layoutOf(nested, recency, { height: 800, width: 1200 });
    expect(at1200.folded).toEqual([]);
    expect(at1200.slots.map((slot) => slot.paneId)).toEqual(["L", "B", "C", "D"]);
    for (const slot of at1200.slots) expect(slot.width).toBeGreaterThanOrEqual(minPaneWidth);

    const at800 = layoutOf(nested, recency, { height: 800, width: 800 });
    expect(at800.folded).toEqual(["L"]);
    expect(at800.slots.map((slot) => slot.paneId)).toEqual(["B", "C", "D"]);
    for (const slot of at800.slots) expect(slot.width).toBeGreaterThanOrEqual(minPaneWidth);

    const at700 = layoutOf(nested, recency, { height: 800, width: 700 });
    expect(at700.folded).toEqual(["L", "D", "B"]);
    expect(at700.slots.map((slot) => slot.paneId)).toEqual(["C"]);
  });

  it("folds least-recently-used panes on narrower viewports and enforces 380 px floor", () => {
    let tree: Arrangement = leafOf("pane-1");
    tree = openPane(tree, "pane-1", "pane-2");
    tree = openPane(tree, "pane-2", "pane-3");
    tree = openPane(tree, "pane-3", "pane-4");

    let recency: ReadonlyArray<string> = ["pane-1", "pane-2", "pane-3", "pane-4"];
    recency = touchRecency(recency, "pane-1");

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

  it("shows only the single most-recent pane when the window is narrower than 380 px", () => {
    const horizontal = openPane(leafOf("first"), "first", "second");
    const narrowHorizontal = layoutOf(horizontal, ["first", "second"], { height: 640, width: 320 });
    expect(narrowHorizontal.folded).toEqual(["first"]);
    expect(narrowHorizontal.slots).toEqual([{ height: 640, paneId: "second", width: 320, x: 0, y: 0 }]);

    const vertical = splitDown(leafOf("top"), "top", "bottom");
    const narrowVertical = layoutOf(vertical, ["bottom", "top"], { height: 640, width: 320 });
    expect(narrowVertical.folded).toEqual(["bottom"]);
    expect(narrowVertical.slots).toEqual([{ height: 640, paneId: "top", width: 320, x: 0, y: 0 }]);

    const grid = split("vertical", [
      split("horizontal", [leafOf("a"), leafOf("b")]),
      split("horizontal", [leafOf("c"), leafOf("d")]),
    ]);
    const narrowGrid = layoutOf(grid, ["d", "a", "c", "b"], { height: 640, width: 300 });
    expect(narrowGrid.folded).toEqual(["d", "a", "c"]);
    expect(narrowGrid.slots).toEqual([{ height: 640, paneId: "b", width: 300, x: 0, y: 0 }]);
  });

  it("holds 4x2 limits, 380 px floor, LRU fold order, and no-fold-when-fit invariants across random trees", () => {
    const nextRandom = createSeededRandom(20261202);
    const edges = ["left", "right", "top", "bottom"] as const;

    for (let trial = 0; trial < 200; trial += 1) {
      let tree: Arrangement = leafOf("pane-0");
      let nextIndex = 1;
      const operations = 1 + Math.floor(nextRandom() * 14);
      for (let step = 0; step < operations; step += 1) {
        const currentIds = paneIdsOf(tree);
        const target = currentIds[Math.floor(nextRandom() * currentIds.length)];
        if (target === undefined) break;
        const choice = nextRandom();
        if (choice < 0.4) {
          tree = openPane(tree, target, `pane-${nextIndex}`);
          nextIndex += 1;
        } else if (choice < 0.7) {
          tree = splitDown(tree, target, `pane-${nextIndex}`);
          nextIndex += 1;
        } else if (choice < 0.88 && currentIds.length > 1) {
          const dragged = currentIds[Math.floor(nextRandom() * currentIds.length)];
          const edge = edges[Math.floor(nextRandom() * edges.length)];
          if (dragged !== undefined && edge !== undefined) tree = dropOnEdge(tree, dragged, target, edge);
        } else if (tree._tag === "Split") {
          const dividerIndex = Math.floor(nextRandom() * (tree.children.length - 1));
          tree = resizeSplit(tree, [], dividerIndex, 0.1 + nextRandom() * 0.8);
        }
      }

      expect(isValidArrangement(tree)).toBe(true);
      expect(countAxisSpan(tree, "horizontal")).toBeLessThanOrEqual(maxColumns);
      expect(countAxisSpan(tree, "vertical")).toBeLessThanOrEqual(maxRows);
      expect(paneIdsOf(tree).length).toBeLessThanOrEqual(maxPanes);

      const ids = [...paneIdsOf(tree)];
      for (let index = ids.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(nextRandom() * (index + 1));
        const current = ids[index];
        const chosen = ids[swap];
        if (current !== undefined && chosen !== undefined) {
          ids[index] = chosen;
          ids[swap] = current;
        }
      }

      const lruOrder = panesByRecencyOf(tree, ids);
      const minNeeded = requiredWidthOf(tree, () => true, minPaneWidth);
      const widths = [260, 379, 380, 760, 1140, 1520, minNeeded, Math.floor(200 + nextRandom() * 1800)];

      for (const width of widths) {
        const height = 720;
        const layout = layoutOf(tree, ids, { height, width });

        expect(layout.folded.length + layout.slots.length).toBe(ids.length);
        expect(layout.folded).toEqual(lruOrder.slice(0, layout.folded.length));

        if (width >= minNeeded) {
          expect(layout.folded).toEqual([]);
        }
        if (width < minPaneWidth) {
          expect(layout.slots).toHaveLength(1);
          expect(layout.slots[0]?.paneId).toBe(lruOrder[lruOrder.length - 1]);
        } else {
          for (const slot of layout.slots) {
            expect(slot.width).toBeGreaterThanOrEqual(minPaneWidth - 1e-6);
          }
        }

        const totalArea = layout.slots.reduce((sum, slot) => sum + slot.width * slot.height, 0);
        expect(totalArea).toBeCloseTo(width * height, 4);
      }
    }
  });
});
