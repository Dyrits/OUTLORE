import { describe, expect, it } from "vitest";
import { type Arrangement, leafOf, type SplitDivider } from "../../src/shell/arrangement";
import { layoutWithDividersOf } from "../../src/shell/arrangement/arrangementLayout";
import { foldedNotchesOf } from "../../src/shell/arrangement/arrangementNotches";
import { resizedWeightsOf, setSplitWeights } from "../../src/shell/arrangement/arrangementResize";
import {
  dividerFractionAfterActionOf,
  dividerFractionAfterKeyOf,
  dividerHitSizeOf,
  dividerOrientationOf,
  dividerValuePercentOf,
  pointerDividerHitSize,
  touchDividerHitSize,
} from "../../src/shell/arrangement/paneDividerRules";
import {
  focusedStateOf,
  foldedAfterClose,
  paneLayoutOf,
  resizedStateOf,
  stateForScope,
} from "../../src/shell/arrangement/paneTreeState";

const split = (axis: "horizontal" | "vertical", children: Arrangement[], weights?: number[]): Arrangement => ({
  _tag: "Split",
  axis,
  children,
  weights: weights ?? children.map(() => 1 / children.length),
});

const drag = (tree: Arrangement, divider: SplitDivider, pixels: number) => {
  const nextWeights = resizedWeightsOf(tree, divider, divider.firstFraction + pixels / divider.splitSize);
  return nextWeights === null ? tree : setSplitWeights(tree, divider.path, nextWeights);
};

describe("dividers of an arrangement with folded panes and nested splits", () => {
  it("keeps the original tree's divider so dragging B|C moves B and C and leaves A alone", () => {
    const tree = split("horizontal", [leafOf("A"), leafOf("B"), leafOf("C")]);
    const layout = layoutWithDividersOf(tree, ["A", "B", "C"], { height: 600, width: 1200 }, 380, new Set(["A"]));
    expect(layout.slots.map((slot) => slot.paneId)).toEqual(["B", "C"]);
    expect(layout.dividers.map((divider) => [divider.path, divider.dividerIndex])).toEqual([[[], 1]]);
    const [divider] = layout.dividers;
    if (divider === undefined) throw new Error("no divider");
    const resized = drag(tree, divider, 120);
    if (resized._tag !== "Split") throw new Error("not a split");
    expect(resized.weights[0]).toBeCloseTo(1 / 3);
    expect(resized.weights[1]).toBeGreaterThan(1 / 3);
  });

  it("gives a split left with one shown child its whole space with paths into the original tree", () => {
    const tree = split("horizontal", [leafOf("A"), split("vertical", [leafOf("B"), leafOf("C")])]);
    const layout = layoutWithDividersOf(tree, ["A", "B", "C"], { height: 600, width: 1000 }, 380, new Set(["B"]));
    expect(layout.slots.map((slot) => [slot.paneId, slot.height])).toEqual([
      ["A", 600],
      ["C", 600],
    ]);
    expect(layout.dividers.map((divider) => [divider.path, divider.dividerIndex])).toEqual([[[], 0]]);
  });

  it("produces nested split dividers with accurate geometry and updates nested weights on drag", () => {
    const nested = split("horizontal", [
      leafOf("L"),
      split("vertical", [split("horizontal", [leafOf("B"), leafOf("C")]), leafOf("D")]),
    ]);
    const layout = layoutWithDividersOf(nested, ["L", "D", "B", "C"], { height: 800, width: 1800 }, 380);
    expect(layout.folded).toEqual([]);
    expect(layout.dividers.map((divider) => [divider.axis, divider.path, divider.dividerIndex])).toEqual([
      ["horizontal", [], 0],
      ["horizontal", [1, 0], 0],
      ["vertical", [1], 0],
    ]);

    const innerHorizontal = layout.dividers[1];
    if (innerHorizontal === undefined) throw new Error("missing inner horizontal divider");
    expect(innerHorizontal.height).toBeCloseTo(400);
    expect(innerHorizontal.y).toBeCloseTo(0);

    const resized = drag(nested, innerHorizontal, 50);
    const updated = layoutWithDividersOf(resized, ["L", "D", "B", "C"], { height: 800, width: 1800 }, 380);
    const slotB = updated.slots.find((slot) => slot.paneId === "B");
    const slotC = updated.slots.find((slot) => slot.paneId === "C");
    expect(slotB?.width).toBeGreaterThan(slotC?.width ?? 0);
  });
  it("emits a divider across a folded middle pane and resizes its visible neighbors without changing the folded weight", () => {
    const tree = split("horizontal", [leafOf("A"), leafOf("B"), leafOf("C")]);
    const bounds = { height: 600, width: 1200 };
    const initial = { arrangement: tree, explicitlyFolded: ["B"], recency: ["B", "A", "C"] };
    const before = paneLayoutOf(initial, bounds, 380);
    expect(before.slots.map((slot) => [slot.paneId, slot.width])).toEqual([
      ["A", 600],
      ["C", 600],
    ]);
    expect(before.dividers).toHaveLength(1);
    const [divider] = before.dividers;
    if (divider === undefined) throw new Error("missing divider between A and C");
    expect(divider.dividerIndex).toBe(0);
    expect(divider.secondIndex).toBe(2);

    const resized = resizedStateOf(initial, divider, divider.firstFraction + 100 / divider.splitSize);
    if (resized.arrangement === null || resized.arrangement._tag !== "Split") throw new Error("expected split");
    expect(resized.arrangement.weights[1]).toBeCloseTo(1 / 3, 6);

    const after = paneLayoutOf(resized, bounds, 380);
    expect(after.slots.map((slot) => slot.paneId)).toEqual(["A", "C"]);
    expect(after.slots[0]?.width).toBeCloseTo(700, 6);
    expect(after.slots[1]?.width).toBeCloseTo(500, 6);

    const unfolded = focusedStateOf(resized, "B");
    if (unfolded.arrangement === null || unfolded.arrangement._tag !== "Split") throw new Error("expected split");
    expect(unfolded.explicitlyFolded).toEqual([]);
    expect(unfolded.arrangement.weights[1]).toBeCloseTo(1 / 3, 6);
  });

  it("emits a divider across a width-folded middle pane and supports keyboard steps", () => {
    const tree = split("horizontal", [leafOf("A"), leafOf("B"), leafOf("C")]);
    const bounds = { height: 600, width: 900 };
    const initial = { arrangement: tree, explicitlyFolded: [], recency: ["B", "A", "C"] };
    const before = paneLayoutOf(initial, bounds, 380);
    expect(before.folded).toEqual(["B"]);
    expect(before.slots.map((slot) => slot.paneId)).toEqual(["A", "C"]);
    expect(before.dividers).toHaveLength(1);
    const [divider] = before.dividers;
    if (divider === undefined) throw new Error("missing divider between A and C");

    const nextFraction = dividerFractionAfterKeyOf(divider, "ArrowRight", false);
    expect(nextFraction).not.toBeNull();
    if (nextFraction === null) throw new Error("expected next fraction");
    const resized = resizedStateOf(initial, divider, nextFraction);
    if (resized.arrangement === null || resized.arrangement._tag !== "Split") throw new Error("expected split");
    expect(resized.arrangement.weights[1]).toBeCloseTo(1 / 3, 6);

    const after = paneLayoutOf(resized, bounds, 380);
    expect(after.slots[0]?.width).toBeCloseTo(495, 6);
    expect(after.slots[1]?.width).toBeCloseTo(405, 6);
  });
});

describe("dragging a divider whose pane is held at its minimum width", () => {
  it("starts from where the boundary is shown so the boundary follows the pointer at once", () => {
    const tree = split("horizontal", [leafOf("A"), leafOf("B")], [0.1, 0.9]);
    const bounds = { height: 600, width: 800 };
    const before = layoutWithDividersOf(tree, ["A", "B"], bounds, 380);
    const [divider] = before.dividers;
    if (divider === undefined) throw new Error("no divider");
    expect(divider.firstFraction).toBeCloseTo(380 / 800);
    const after = layoutWithDividersOf(drag(tree, divider, 20), ["A", "B"], bounds, 380);
    expect(after.slots[0]?.width).toBeCloseTo(400);
  });

  it("moves a clamped pane in a three-pane split to the exact dragged widths without breaking the 380 px floor", () => {
    const tree = split("horizontal", [leafOf("A"), leafOf("B"), leafOf("C")], [0.1, 0.45, 0.45]);
    const bounds = { height: 600, width: 1600 };
    const initial = { arrangement: tree, explicitlyFolded: [], recency: ["A", "B", "C"] };
    const before = paneLayoutOf(initial, bounds, 380);
    expect(before.slots.map((slot) => Math.round(slot.width))).toEqual([380, 610, 610]);
    const [divider] = before.dividers;
    if (divider === undefined) throw new Error("no divider");

    const nudged = resizedStateOf(initial, divider, divider.firstFraction + 20 / divider.splitSize);
    const afterNudge = paneLayoutOf(nudged, bounds, 380);
    expect(afterNudge.slots[0]?.width).toBeCloseTo(400, 6);
    expect(afterNudge.slots[1]?.width).toBeCloseTo(590, 6);
    expect(afterNudge.slots[2]?.width).toBeCloseTo(610, 6);

    const draggedLeft = resizedStateOf(initial, divider, divider.firstFraction - 50 / divider.splitSize);
    const afterLeft = paneLayoutOf(draggedLeft, bounds, 380);
    expect(afterLeft.slots[0]?.width).toBeCloseTo(380, 6);
    expect(afterLeft.slots[1]?.width).toBeCloseTo(610, 6);
    expect(afterLeft.slots[2]?.width).toBeCloseTo(610, 6);

    const draggedRight = resizedStateOf(initial, divider, divider.firstFraction + 500 / divider.splitSize);
    const afterRight = paneLayoutOf(draggedRight, bounds, 380);
    expect(afterRight.slots[0]?.width).toBeCloseTo(610, 6);
    expect(afterRight.slots[1]?.width).toBeCloseTo(380, 6);
    expect(afterRight.slots[2]?.width).toBeCloseTo(610, 6);
  });
});

describe("placing folded panes on per-row edge notches", () => {
  it("anchors left and right folded panes to the nearest edge in their own row", () => {
    const grid = split("vertical", [
      split("horizontal", [leafOf("top-left"), leafOf("top-right")]),
      split("horizontal", [leafOf("bot-left"), leafOf("bot-right")]),
    ]);
    const bounds = { height: 600, width: 600 };
    const layout = layoutWithDividersOf(
      grid,
      ["top-left", "bot-right", "top-right", "bot-left"],
      bounds,
      380,
      new Set(["top-left", "bot-right"]),
    );
    const notches = foldedNotchesOf(grid, layout.slots, ["top-left", "bot-right"], bounds);
    expect(notches).toEqual([
      { anchorPaneId: "top-right", paneIds: ["top-left"], side: "left" },
      { anchorPaneId: "bot-left", paneIds: ["bot-right"], side: "right" },
    ]);
  });
});

describe("computing divider orientation, hit area, keyboard resize, and assistive actions", () => {
  it("maps split axis to separator ARIA orientation and selects larger hit strips on touch", () => {
    expect(dividerOrientationOf("horizontal")).toBe("vertical");
    expect(dividerOrientationOf("vertical")).toBe("horizontal");
    expect(dividerHitSizeOf(false)).toBe(pointerDividerHitSize);
    expect(dividerHitSizeOf(true)).toBe(touchDividerHitSize);
    expect(touchDividerHitSize).toBeGreaterThan(pointerDividerHitSize);
  });

  it("resizes dividers with arrow keys, Shift steps, Home/End, and native adjustable actions", () => {
    const horizontalDivider: SplitDivider = {
      axis: "horizontal",
      dividerIndex: 0,
      firstFraction: 0.5,
      height: 600,
      pairFraction: 1,
      path: [],
      secondIndex: 1,
      splitSize: 1000,
      visibleFloors: [380, 380],
      visibleIndices: [0, 1],
      visiblePairIndex: 0,
      visibleSizes: [500, 500],
      weights: [0.5, 0.5],
      width: 0,
      x: 500,
      y: 0,
    };
    const verticalDivider: SplitDivider = { ...horizontalDivider, axis: "vertical" };

    expect(dividerValuePercentOf(horizontalDivider)).toBe(50);
    expect(dividerFractionAfterKeyOf(horizontalDivider, "ArrowRight", false)).toBeCloseTo(0.55);
    expect(dividerFractionAfterKeyOf(horizontalDivider, "ArrowLeft", true)).toBeCloseTo(0.35);
    expect(dividerFractionAfterKeyOf(horizontalDivider, "ArrowUp", false)).toBeNull();
    expect(dividerFractionAfterKeyOf(verticalDivider, "ArrowDown", false)).toBeCloseTo(0.55);
    expect(dividerFractionAfterKeyOf(verticalDivider, "ArrowUp", false)).toBeCloseTo(0.45);
    expect(dividerFractionAfterKeyOf(verticalDivider, "ArrowLeft", false)).toBeNull();
    expect(dividerFractionAfterKeyOf(horizontalDivider, "Home", false)).toBe(0);
    expect(dividerFractionAfterKeyOf(horizontalDivider, "End", false)).toBe(1);

    expect(dividerFractionAfterActionOf(horizontalDivider, "increment")).toBeCloseTo(0.55);
    expect(dividerFractionAfterActionOf(horizontalDivider, "decrement")).toBeCloseTo(0.45);
    expect(dividerFractionAfterActionOf(horizontalDivider, "activate")).toBeNull();
  });
});

describe("scoping and closing pane tree state", () => {
  it("loads the new scope's state at once without leaking the previous scope", () => {
    const previous = {
      arrangement: leafOf("old"),
      explicitlyFolded: [],
      persistMode: "immediate" as const,
      recency: ["old"],
      revision: 2,
      scopeKey: "a",
    };
    const loaded = stateForScope(previous, "b", () => ({
      arrangement: leafOf("new"),
      explicitlyFolded: [],
      recency: [],
    }));
    expect(loaded.arrangement).toEqual(leafOf("new"));
    expect(loaded.scopeKey).toBe("b");
    expect(loaded.revision).toBe(0);
    expect(loaded.persistMode).toBe("none");
    expect(stateForScope(previous, "a", () => ({ arrangement: null, explicitlyFolded: [], recency: [] }))).toBe(
      previous,
    );
  });

  it("unfolds the rest when closing a pane leaves only folded panes", () => {
    expect(foldedAfterClose(["A"], leafOf("A"))).toEqual([]);
    const tree = split("horizontal", [leafOf("A"), leafOf("C")]);
    expect(foldedAfterClose(["A", "B"], tree)).toEqual(["A"]);
  });
});
