import { describe, expect, it } from "vitest";
import { type Arrangement, leafOf, paneIdsOf } from "../../src/shell/arrangement";
import { countAxisSpan, openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import { openPaneOf } from "../../src/shell/arrangement/arrangementOpening";
import {
  closedStateOf,
  droppedStateOf,
  focusedStateOf,
  foldedStateOf,
  initialPaneTreeStateOf,
  openedStateOf,
  type PaneTreeState,
  paneLayoutOf,
  prunedStateOf,
  resizedStateOf,
  splitStateOf,
} from "../../src/shell/arrangement/paneTreeState";
import { createSeededRandom } from "../fixtures/seededRandom";

const stateOf = (partial: Partial<PaneTreeState>): PaneTreeState => ({
  arrangement: null,
  explicitlyFolded: [],
  recency: [],
  ...partial,
});

describe("opening panes past the 4-column cap (D4)", () => {
  it("places a fifth pane into a free second-row slot before replacing any pane", () => {
    let tree: Arrangement = leafOf("col-1");
    tree = openPane(tree, "col-1", "col-2");
    tree = openPane(tree, "col-2", "col-3");
    tree = openPane(tree, "col-3", "col-4");

    const belowSource = openPaneOf(tree, ["col-1", "col-2", "col-3", "col-4"], "col-2", "errand-5");
    expect(belowSource.placement).toBe("below");
    expect(belowSource.replacedPaneId).toBeNull();
    expect(countAxisSpan(belowSource.tree, "horizontal")).toBe(4);
    expect(countAxisSpan(belowSource.tree, "vertical")).toBe(2);
    expect(paneIdsOf(belowSource.tree)).toContain("errand-5");

    // When the source's column already has 2 rows, take another column's free second-row slot.
    const belowOther = openPaneOf(
      belowSource.tree,
      ["col-1", "col-3", "col-4", "col-2", "errand-5"],
      "col-2",
      "errand-6",
    );
    expect(belowOther.placement).toBe("below");
    expect(belowOther.replacedPaneId).toBeNull();
    expect(paneIdsOf(belowOther.tree)).toHaveLength(6);
  });

  it("fills a free slot beside a pane of another row when no pane can split below", () => {
    let tree: Arrangement = leafOf("top-1");
    tree = openPane(tree, "top-1", "top-2");
    tree = openPane(tree, "top-2", "top-3");
    tree = openPane(tree, "top-3", "top-4");
    // One split under the whole top row makes a second row that no single column owns.
    tree = {
      _tag: "Split",
      axis: "vertical",
      children: [tree, openPane(openPane(leafOf("low-1"), "low-1", "low-2"), "low-2", "low-3")],
      weights: [0.5, 0.5],
    };

    const opened = openPaneOf(tree, paneIdsOf(tree), "top-1", "errand");
    expect(opened.placement).toBe("elsewhere");
    expect(opened.replacedPaneId).toBeNull();
    expect(paneIdsOf(opened.tree)).toHaveLength(8);
    expect(countAxisSpan(opened.tree, "horizontal")).toBe(4);
    expect(countAxisSpan(opened.tree, "vertical")).toBe(2);
  });

  it("replaces no pane while a slot is free, whatever the shape", () => {
    const nextRandom = createSeededRandom(889);
    const replacedBelowCap: Arrangement[] = [];
    for (let trial = 0; trial < 500; trial += 1) {
      let tree: Arrangement = leafOf("pane-0");
      for (let step = 1; step < 16; step += 1) {
        const ids = paneIdsOf(tree);
        if (ids.length >= 8) break;
        const source = ids[Math.floor(nextRandom() * ids.length)] ?? "pane-0";
        if (nextRandom() < 0.5) {
          tree = openPane(tree, source, `pane-${step}`);
          continue;
        }
        tree = splitDown(tree, source, `pane-${step}`);
      }
      if (paneIdsOf(tree).length === 8) continue;
      for (const source of paneIdsOf(tree)) {
        if (openPaneOf(tree, paneIdsOf(tree), source, "errand").placement === "replaced") replacedBelowCap.push(tree);
      }
    }
    expect(replacedBelowCap).toEqual([]);
  });

  it("replaces the least recently used pane other than the source when all 8 slots are full", () => {
    let tree: Arrangement = leafOf("c1-t");
    tree = openPane(tree, "c1-t", "c2-t");
    tree = openPane(tree, "c2-t", "c3-t");
    tree = openPane(tree, "c3-t", "c4-t");
    tree = splitDown(tree, "c1-t", "c1-b");
    tree = splitDown(tree, "c2-t", "c2-b");
    tree = splitDown(tree, "c3-t", "c3-b");
    tree = splitDown(tree, "c4-t", "c4-b");

    // c1-t is the oldest AND the source, so the next-oldest (c2-b) is replaced instead of the source.
    const recency = ["c1-t", "c2-b", "c3-b", "c4-b", "c1-b", "c2-t", "c3-t", "c4-t"];
    const replaced = openPaneOf(tree, recency, "c1-t", "errand-9");
    expect(replaced.placement).toBe("replaced");
    expect(replaced.replacedPaneId).toBe("c2-b");
    expect(paneIdsOf(replaced.tree)).toContain("errand-9");
    expect(paneIdsOf(replaced.tree)).toContain("c1-t");
    expect(paneIdsOf(replaced.tree)).not.toContain("c2-b");
  });

  it("reports present, unfolds, and focuses when opening a pane that is already open", () => {
    const initial = stateOf({
      arrangement: openPane(leafOf("a"), "a", "b"),
      explicitlyFolded: ["a"],
      recency: ["a", "b"],
    });
    const unfolded = openedStateOf(initial, "b", "a");
    expect(unfolded.result.placement).toBe("present");
    expect(unfolded.state.explicitlyFolded).toEqual([]);
    expect(unfolded.state.recency).toEqual(["b", "a"]);

    // Opening the already-focused un-folded pane is a no-op returning the exact same state.
    const noop = openedStateOf(unfolded.state, "b", "a");
    expect(noop.result.placement).toBe("present");
    expect(noop.state).toBe(unfolded.state);
  });
});

describe("transitioning pane tree reducer state", () => {
  it("loads saved folded panes or falls back to the initial pane", () => {
    expect(initialPaneTreeStateOf(null, "quest")).toEqual({
      arrangement: leafOf("quest"),
      explicitlyFolded: [],
      recency: ["quest"],
    });
    expect(initialPaneTreeStateOf(null, null)).toEqual({ arrangement: null, explicitlyFolded: [], recency: [] });

    const saved = {
      arrangement: openPane(leafOf("quest"), "quest", "errand"),
      folded: ["errand"],
      openedAt: 100,
      recency: ["quest", "errand"],
      updatedAt: 90,
    };
    expect(initialPaneTreeStateOf(saved, "fallback")).toEqual({
      arrangement: saved.arrangement,
      explicitlyFolded: ["errand"],
      recency: ["quest", "errand"],
    });
  });

  it("splits, drops, folds, focuses, resizes, and closes without leaving all panes folded", () => {
    let state = initialPaneTreeStateOf(null, "q");
    state = openedStateOf(state, "q", "e1").state;
    state = splitStateOf(state, "e1", "e2");
    expect(paneIdsOf(state.arrangement ?? leafOf("none"))).toEqual(["q", "e1", "e2"]);

    // Folding e2 leaves q and e1 shown; folding e1 leaves q shown; folding q is refused.
    state = foldedStateOf(state, "e2");
    state = foldedStateOf(state, "e1");
    expect(state.explicitlyFolded).toEqual(["e2", "e1"]);
    expect(foldedStateOf(state, "q")).toBe(state);

    // Closing the only shown pane unfolds the folded survivors.
    const afterClose = closedStateOf(state, "q");
    expect(afterClose.explicitlyFolded).toEqual([]);
    expect(paneIdsOf(afterClose.arrangement ?? leafOf("none"))).toEqual(["e1", "e2"]);

    // Focusing unfolds a folded pane and moves it to the end of recency.
    const folded = foldedStateOf(afterClose, "e1");
    const focused = focusedStateOf(folded, "e1");
    expect(focused.explicitlyFolded).toEqual([]);
    expect(focused.recency[focused.recency.length - 1]).toBe("e1");

    // Dropping moves a pane and touches its recency.
    const moved = droppedStateOf(focused, "e2", "e1", "left");
    expect(paneIdsOf(moved.arrangement ?? leafOf("none"))).toEqual(["e2", "e1"]);

    // Resizing via a computed divider updates the split weights.
    const layout = paneLayoutOf(moved, { height: 600, width: 1000 }, 380);
    const [divider] = layout.dividers;
    if (divider === undefined) throw new Error("expected a divider");
    const resized = resizedStateOf(moved, divider, 0.65);
    expect(resized.arrangement).not.toBe(moved.arrangement);
  });

  it("prunes only when given a known valid pane list and leaves null lists untouched", () => {
    let tree: Arrangement = leafOf("quest");
    tree = openPane(tree, "quest", "errand-a");
    tree = splitDown(tree, "errand-a", "errand-b");
    const state = stateOf({
      arrangement: tree,
      explicitlyFolded: ["errand-b"],
      recency: ["quest", "errand-a", "errand-b"],
    });

    expect(prunedStateOf(state, null)).toBe(state);
    expect(prunedStateOf(state, ["quest", "errand-a", "errand-b"])).toBe(state);

    // Archiving errand-a while open drops it and preserves the remaining shape.
    const afterArchive = prunedStateOf(state, ["quest", "errand-b"]);
    expect(paneIdsOf(afterArchive.arrangement ?? leafOf("none"))).toEqual(["quest", "errand-b"]);
    expect(afterArchive.explicitlyFolded).toEqual(["errand-b"]);

    // Archiving quest too leaves only errand-b, which must unfold so panes never vanish.
    const afterArchiveQuest = prunedStateOf(afterArchive, ["errand-b"]);
    expect(afterArchiveQuest.arrangement).toEqual(leafOf("errand-b"));
    expect(afterArchiveQuest.explicitlyFolded).toEqual([]);
  });
});
