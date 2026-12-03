import { type Arrangement, paneIdsOf } from "./arrangement";
import { panesByRecencyOf } from "./arrangementOpening";

/** The narrowest width a tree takes with each shown pane at the minimum width: columns add up, rows take the widest. */
export const requiredWidthOf = (
  node: Arrangement,
  isShown: (paneId: string) => boolean,
  minimumWidth: number,
): number => {
  if (node._tag === "Leaf") return isShown(node.paneId) ? minimumWidth : 0;
  const widths = node.children.map((child) => requiredWidthOf(child, isShown, minimumWidth));
  return node.axis === "horizontal"
    ? widths.reduce((total, width) => total + width, 0)
    : widths.reduce((widest, width) => Math.max(widest, width), 0);
};

/**
 * The panes folded, in least-recently-used order, until the shown ones fit `width` at the minimum width. The most
 * recently used pane is never folded, so a window narrower than one pane shows that pane alone.
 */
export const foldedForWidthOf = (
  tree: Arrangement,
  recency: ReadonlyArray<string>,
  width: number,
  minimumWidth: number,
  excluded: ReadonlySet<string>,
): ReadonlyArray<string> => {
  const shown = new Set(paneIdsOf(tree).filter((paneId) => !excluded.has(paneId)));
  const ordered = panesByRecencyOf(tree, recency).filter((paneId) => shown.has(paneId));
  const folded: string[] = [];

  for (const candidate of ordered) {
    if (shown.size <= 1) break;
    if (requiredWidthOf(tree, (paneId) => shown.has(paneId), minimumWidth) <= width) break;
    shown.delete(candidate);
    folded.push(candidate);
  }
  return folded;
};

/**
 * Divides `available` among children by weight with each child at least its floor; when the floors cannot all fit,
 * which folding prevents for more than one shown pane, the widths follow the weights alone.
 */
export const distributeWidthsOf = (
  available: number,
  weights: ReadonlyArray<number>,
  floors: ReadonlyArray<number>,
): ReadonlyArray<number> => {
  const count = weights.length;
  const floorTotal = floors.reduce((total, floor) => total + floor, 0);
  if (count <= 1 || floorTotal > available) return weights.map((weight) => available * weight);

  const locked = new Set<number>();
  const widths = new Array<number>(count).fill(0);
  while (locked.size < count) {
    const lockedTotal = [...locked].reduce((total, index) => total + (floors[index] ?? 0), 0);
    const remaining = available - lockedTotal;
    const unlockedWeight = weights.reduce((total, weight, index) => (locked.has(index) ? total : total + weight), 0);
    let hasNewlyLocked = false;
    for (let index = 0; index < count; index += 1) {
      if (locked.has(index)) continue;
      const floor = floors[index] ?? 0;
      const share = unlockedWeight > 0 ? (weights[index] ?? 0) / unlockedWeight : 1 / (count - locked.size);
      const candidate = remaining * share;
      if (candidate < floor) {
        locked.add(index);
        widths[index] = floor;
        hasNewlyLocked = true;
      } else {
        widths[index] = candidate;
      }
    }
    if (!hasNewlyLocked) break;
  }
  return widths;
};
