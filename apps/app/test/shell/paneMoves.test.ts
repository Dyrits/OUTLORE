import { describe, expect, it } from "vitest";
import { type Arrangement, layoutOf, leafOf } from "../../src/shell/arrangement";
import { openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import { isDroppablePaneOf, listedEdgesOf, movableEdgesOf, paneMoveTargetOf } from "../../src/shell/paneMoves";

const slotsOf = (tree: Arrangement) => layoutOf(tree, [], { height: 800, width: 4000 }).slots;

const movable = (tree: Arrangement, paneId: string) => listedEdgesOf(movableEdgesOf(tree, slotsOf(tree), paneId));

const targetOf = (tree: Arrangement, paneId: string, edge: "left" | "right" | "top" | "bottom") =>
  paneMoveTargetOf(tree, slotsOf(tree), paneId, edge);

const row = openPane(openPane(leafOf("a"), "a", "b"), "b", "c");
const column = splitDown(leafOf("a"), "a", "b");
const stackBeside = splitDown(openPane(leafOf("a"), "a", "b"), "b", "c");

describe("moving a pane from its menu", () => {
  it("drops a pane of a row on the neighbor of the side it moves toward", () => {
    expect(targetOf(row, "b", "left")).toBe("a");
    expect(targetOf(row, "b", "right")).toBe("c");
  });

  it("stacks a pane of a row over or under a pane beside it", () => {
    expect(targetOf(row, "b", "top")).toBe("a");
    expect(targetOf(row, "b", "bottom")).toBe("a");
    expect(movable(row, "a")).toEqual(["right", "top", "bottom"]);
  });

  it("swaps the panes of a column, and sets one beside the other", () => {
    expect(movable(column, "a")).toEqual(["left", "right", "bottom"]);
    expect(targetOf(column, "a", "bottom")).toBe("b");
    expect(targetOf(column, "a", "right")).toBe("b");
  });

  it("takes a stacked pane to the pane across from its column", () => {
    expect(targetOf(stackBeside, "c", "left")).toBe("a");
    expect(targetOf(stackBeside, "c", "top")).toBe("b");
    expect(targetOf(stackBeside, "c", "right")).toBe("b");
  });

  it("offers no side a drop would not fit on", () => {
    expect(movable(stackBeside, "a")).toEqual(["right"]);
  });

  it("offers nothing to a pane alone or not shown", () => {
    expect(movable(leafOf("a"), "a")).toEqual([]);
    expect(movable(row, "missing")).toEqual([]);
  });
});

describe("accepting a dragged pane", () => {
  it("takes an open pane and a pane of the quest, and no other", () => {
    expect(isDroppablePaneOf("open", ["open"], null)).toBe(true);
    expect(isDroppablePaneOf("listed", ["open"], ["listed"])).toBe(true);
    expect(isDroppablePaneOf("foreign", ["open"], ["listed"])).toBe(false);
    expect(isDroppablePaneOf("unread", ["open"], null)).toBe(false);
  });
});
