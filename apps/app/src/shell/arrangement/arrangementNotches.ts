import { type Arrangement, normalizeWeights } from "./arrangement";
import type { LayoutBounds, PaneSlot } from "./arrangementLayout";

/** The folded panes shown as notches on one edge of a shown pane, in the order of the tree. */
export type FoldedNotches = {
  readonly anchorPaneId: string;
  readonly paneIds: ReadonlyArray<string>;
  readonly side: "left" | "right";
};

type Center = { readonly x: number; readonly y: number };
type Rect = { readonly height: number; readonly width: number; readonly x: number; readonly y: number };

const centersOf = (node: Arrangement, rect: Rect, into: Map<string, Center>) => {
  if (node._tag === "Leaf") {
    into.set(node.paneId, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    return;
  }
  const weights = normalizeWeights(node.weights, node.children.length);
  let cursor = node.axis === "horizontal" ? rect.x : rect.y;
  node.children.forEach((child, index) => {
    const weight = weights[index] ?? 0;
    const childRect =
      node.axis === "horizontal"
        ? { height: rect.height, width: rect.width * weight, x: cursor, y: rect.y }
        : { height: rect.height * weight, width: rect.width, x: rect.x, y: cursor };
    centersOf(child, childRect, into);
    cursor += node.axis === "horizontal" ? childRect.width : childRect.height;
  });
};

/**
 * Places each folded pane as a notch on the edge of the shown pane nearest where it would stand in its row, on the side
 * it would stand on, so a two-row arrangement keeps the notches of each row beside that row.
 */
export const foldedNotchesOf = (
  tree: Arrangement,
  slots: ReadonlyArray<PaneSlot>,
  folded: ReadonlyArray<string>,
  bounds: LayoutBounds,
): ReadonlyArray<FoldedNotches> => {
  const centers = new Map<string, Center>();
  centersOf(tree, { ...bounds, x: 0, y: 0 }, centers);
  const groups = new Map<string, { anchorPaneId: string; paneIds: string[]; side: "left" | "right" }>();
  const treeOrder = [...centers.keys()];

  for (const paneId of [...folded].sort((current, next) => treeOrder.indexOf(current) - treeOrder.indexOf(next))) {
    const center = centers.get(paneId);
    if (center === undefined) continue;
    const inRow = slots.filter((slot) => slot.y <= center.y && center.y < slot.y + slot.height);
    const distanceOf = (slot: PaneSlot) => Math.abs(slot.x + slot.width / 2 - center.x);
    const anchor = [...(inRow.length > 0 ? inRow : slots)].sort(
      (current, next) => distanceOf(current) - distanceOf(next),
    )[0];
    if (anchor === undefined) continue;
    const side = center.x < anchor.x + anchor.width / 2 ? "left" : "right";
    const key = `${anchor.paneId}\u0000${side}`;
    const group = groups.get(key) ?? { anchorPaneId: anchor.paneId, paneIds: [], side };
    group.paneIds.push(paneId);
    groups.set(key, group);
  }
  return [...groups.values()];
};
