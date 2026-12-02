import { describe, expect, it } from "vitest";
import {
  type Arrangement,
  layoutWithDividersOf,
  leafOf,
  resizeSplit,
  type SplitDivider,
  storedRatioOf,
} from "../../src/shell/arrangement";
import { foldedAfterClose, stateForScope } from "../../src/shell/arrangement/usePaneTree";

const split = (axis: "horizontal" | "vertical", children: Arrangement[], weights?: number[]): Arrangement => ({
  _tag: "Split",
  axis,
  children,
  weights: weights ?? children.map(() => 1 / children.length),
});

const drag = (tree: Arrangement, divider: SplitDivider, pixels: number) =>
  resizeSplit(
    tree,
    divider.path,
    divider.dividerIndex,
    storedRatioOf(tree, divider, divider.firstFraction + pixels / divider.splitSize),
  );

describe("dividers of an arrangement with folded panes", () => {
  it("keep the original tree's divider, so dragging B|C moves B and C and leaves A alone", () => {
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

  it("give a split left with one shown child its whole space, with paths into the original tree", () => {
    const tree = split("horizontal", [leafOf("A"), split("vertical", [leafOf("B"), leafOf("C")])]);
    const layout = layoutWithDividersOf(tree, ["A", "B", "C"], { height: 600, width: 1000 }, 380, new Set(["B"]));
    expect(layout.slots.map((slot) => [slot.paneId, slot.height])).toEqual([
      ["A", 600],
      ["C", 600],
    ]);
    expect(layout.dividers.map((divider) => [divider.path, divider.dividerIndex])).toEqual([[[], 0]]);
  });
});

describe("dragging a divider whose pane is held at its minimum width", () => {
  it("starts from where the boundary is shown, so the boundary follows the pointer at once", () => {
    const tree = split("horizontal", [leafOf("A"), leafOf("B")], [0.1, 0.9]);
    const bounds = { height: 600, width: 800 };
    const before = layoutWithDividersOf(tree, ["A", "B"], bounds, 380);
    const [divider] = before.dividers;
    if (divider === undefined) throw new Error("no divider");
    expect(divider.firstFraction).toBeCloseTo(380 / 800);
    const after = layoutWithDividersOf(drag(tree, divider, 20), ["A", "B"], bounds, 380);
    expect(after.slots[0]?.width).toBeCloseTo(400);
  });
});

describe("the arrangement shown after a host or quest change", () => {
  it("is the new scope's at once, never the previous scope's", () => {
    const previous = { arrangement: leafOf("old"), explicitlyFolded: [], recency: ["old"], scopeKey: "a" };
    const loaded = stateForScope(previous, "b", () => ({
      arrangement: leafOf("new"),
      explicitlyFolded: [],
      recency: [],
    }));
    expect(loaded.arrangement).toEqual(leafOf("new"));
    expect(loaded.scopeKey).toBe("b");
    expect(stateForScope(previous, "a", () => ({ arrangement: null, explicitlyFolded: [], recency: [] }))).toBe(
      previous,
    );
  });
});

describe("closing a pane beside folded ones", () => {
  it("unfolds the rest when only folded panes would be left, so the panes never all vanish", () => {
    expect(foldedAfterClose(["A"], leafOf("A"))).toEqual([]);
    const tree = split("horizontal", [leafOf("A"), leafOf("C")]);
    expect(foldedAfterClose(["A", "B"], tree)).toEqual(["A"]);
  });
});
