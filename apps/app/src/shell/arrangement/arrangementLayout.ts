import { type Arrangement, minPaneWidth, normalizeWeights, paneIdsOf, type SplitAxis } from "./arrangement";
import { distributeWidthsOf, foldedForWidthOf, requiredWidthOf } from "./arrangementWidths";

/** Width and height of the container hosting an arrangement. */
export type LayoutBounds = { readonly height: number; readonly width: number };

/** Pixel rectangle assigned to one visible pane leaf. */
export type PaneSlot = {
  readonly height: number;
  readonly paneId: string;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

/** Interactive divider geometry between two consecutive visible children of a split. */
export type SplitDivider = {
  readonly axis: SplitAxis;
  readonly dividerIndex: number;
  /** Where the boundary is shown: the first child's displayed share of the split, minimum widths included. */
  readonly firstFraction: number;
  readonly height: number;
  /** The displayed share of the split taken by the two children beside the divider. */
  readonly pairFraction: number;
  readonly path: ReadonlyArray<number>;
  /** Original child index of the second visible child beside the divider. */
  readonly secondIndex: number;
  readonly splitSize: number;
  /** Minimum pixel size for each visible child in the split, in visible order. */
  readonly visibleFloors: ReadonlyArray<number>;
  /** Original child indices of every visible child in the split, in visible order. */
  readonly visibleIndices: ReadonlyArray<number>;
  /** Position of the divider's first child inside `visibleIndices`. */
  readonly visiblePairIndex: number;
  /** Displayed pixel sizes of every visible child in the split, in visible order. */
  readonly visibleSizes: ReadonlyArray<number>;
  readonly weights: ReadonlyArray<number>;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

/** Visible pane slots and folded pane identifiers computed for one viewport size. */
export type LayoutResult = { readonly folded: ReadonlyArray<string>; readonly slots: ReadonlyArray<PaneSlot> };

/** Extended layout output including interactive split divider geometry for the host view. */
export type LayoutWithDividers = LayoutResult & { readonly dividers: ReadonlyArray<SplitDivider> };

type Rect = { readonly height: number; readonly width: number; readonly x: number; readonly y: number };
type IndexedChild = { readonly child: Arrangement; readonly originalIndex: number; readonly weight: number };

/** Moves one pane identifier to the most-recent end of the recency list. */
export const touchRecency = (recency: ReadonlyArray<string>, paneId: string): ReadonlyArray<string> => [
  ...recency.filter((entry) => entry !== paneId),
  paneId,
];

type WalkCollector = {
  readonly dividers: SplitDivider[];
  /** Panes folded by the owner or for width: laid out as absent, while paths and divider indexes stay those of the whole tree. */
  readonly hidden: ReadonlySet<string>;
  readonly minimumWidth: number;
  readonly slots: PaneSlot[];
};

const shownChildrenOf = (node: Arrangement, hidden: ReadonlySet<string>): ReadonlyArray<IndexedChild> =>
  node._tag === "Leaf"
    ? []
    : node.children
        .map((child, originalIndex) => ({ child, originalIndex, weight: node.weights[originalIndex] ?? 1 }))
        .filter((item) => paneIdsOf(item.child).some((paneId) => !hidden.has(paneId)));

const childGeometryOf = (
  node: Arrangement,
  shown: ReadonlyArray<IndexedChild>,
  rect: Rect,
  collector: WalkCollector,
): { readonly floors: ReadonlyArray<number>; readonly sizes: ReadonlyArray<number> } => {
  const weights = normalizeWeights(
    shown.map((item) => item.weight),
    shown.length,
  );
  if (node._tag === "Leaf" || node.axis === "vertical") {
    return { floors: shown.map(() => 0), sizes: weights.map((weight) => rect.height * weight) };
  }
  const isShown = (paneId: string) => !collector.hidden.has(paneId);
  const floors = shown.map((item) => requiredWidthOf(item.child, isShown, collector.minimumWidth));
  return { floors, sizes: distributeWidthsOf(rect.width, weights, floors) };
};

const walkLayout = (node: Arrangement, rect: Rect, path: ReadonlyArray<number>, collector: WalkCollector): void => {
  if (node._tag === "Leaf") {
    if (collector.hidden.has(node.paneId)) return;
    collector.slots.push({ height: rect.height, paneId: node.paneId, width: rect.width, x: rect.x, y: rect.y });
    return;
  }
  const isHorizontal = node.axis === "horizontal";
  const shown = shownChildrenOf(node, collector.hidden);
  const { floors, sizes } = childGeometryOf(node, shown, rect, collector);
  const visibleIndices = shown.map((item) => item.originalIndex);
  const splitSize = isHorizontal ? rect.width : rect.height;
  let cursor = isHorizontal ? rect.x : rect.y;

  for (let index = 0; index < shown.length; index += 1) {
    const item = shown[index];
    const size = sizes[index] ?? 0;
    if (item === undefined) continue;
    const childRect = isHorizontal
      ? { height: rect.height, width: size, x: cursor, y: rect.y }
      : { height: size, width: rect.width, x: rect.x, y: cursor };
    walkLayout(item.child, childRect, [...path, item.originalIndex], collector);
    cursor += size;
    const nextItem = shown[index + 1];
    if (nextItem === undefined) continue;
    const pairSize = size + (sizes[index + 1] ?? 0);
    collector.dividers.push({
      axis: node.axis,
      dividerIndex: item.originalIndex,
      firstFraction: splitSize > 0 ? size / splitSize : 0,
      height: isHorizontal ? rect.height : 0,
      pairFraction: splitSize > 0 ? pairSize / splitSize : 0,
      path,
      secondIndex: nextItem.originalIndex,
      splitSize,
      visibleFloors: floors,
      visibleIndices,
      visiblePairIndex: index,
      visibleSizes: sizes,
      weights: node.weights,
      width: isHorizontal ? 0 : rect.width,
      x: isHorizontal ? cursor : rect.x,
      y: isHorizontal ? rect.y : cursor,
    });
  }
};

/** Computes visible pane slots, folded pane identifiers, and split dividers for an arrangement while excluding owner-folded panes. */
export const layoutWithDividersOf = (
  tree: Arrangement,
  recency: ReadonlyArray<string>,
  bounds: LayoutBounds,
  minimumWidth = minPaneWidth,
  excluded: ReadonlySet<string> = new Set(),
): LayoutWithDividers => {
  const width = Math.max(0, bounds.width);
  const minimum = minimumWidth > 0 ? minimumWidth : minPaneWidth;
  const folded = foldedForWidthOf(tree, recency, width, minimum, excluded);
  const collector: WalkCollector = {
    dividers: [],
    hidden: new Set([...excluded, ...folded]),
    minimumWidth: minimum,
    slots: [],
  };
  walkLayout(tree, { height: Math.max(0, bounds.height), width, x: 0, y: 0 }, [], collector);
  return { dividers: collector.dividers, folded, slots: collector.slots };
};

/** Computes pixel slots for every visible pane and folds least-recently-used panes when too narrow. */
export const layoutOf = (
  tree: Arrangement,
  recency: ReadonlyArray<string>,
  bounds: LayoutBounds,
  minimumWidth = minPaneWidth,
): LayoutResult => {
  const { folded, slots } = layoutWithDividersOf(tree, recency, bounds, minimumWidth);
  return { folded, slots };
};
