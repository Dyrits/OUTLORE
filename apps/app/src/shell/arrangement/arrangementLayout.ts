import { type Arrangement, minPaneWidth, paneIdsOf, type SplitAxis } from "./arrangement";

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

/** Interactive divider geometry between two adjacent visible children of a split. */
export type SplitDivider = {
  readonly axis: SplitAxis;
  readonly dividerIndex: number;
  /** Where the boundary is shown: the first child's displayed share of the split, minimum widths included. */
  readonly firstFraction: number;
  /** The displayed share of the split taken by the two children beside the divider. */
  readonly pairFraction: number;
  readonly height: number;
  readonly path: ReadonlyArray<number>;
  readonly splitSize: number;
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

const recencyScoreOf = (node: Arrangement, recency: ReadonlyArray<string>): number =>
  paneIdsOf(node).reduce((latest, paneId) => Math.max(latest, recency.lastIndexOf(paneId)), -1);

const normalizeRawWeights = (items: ReadonlyArray<IndexedChild>): ReadonlyArray<number> => {
  const safe = items.map((item) => (item.weight > 0 && Number.isFinite(item.weight) ? item.weight : 1));
  const total = safe.reduce((sum, weight) => sum + weight, 0);
  return total <= 0 ? items.map(() => 1 / items.length) : safe.map((weight) => weight / total);
};

const distributeHorizontalWidths = (
  availableWidth: number,
  weights: ReadonlyArray<number>,
  minimumWidth: number,
): ReadonlyArray<number> => {
  const count = weights.length;
  if (count === 0) return [];
  if (count === 1 || availableWidth < minimumWidth * count) return weights.map((weight) => availableWidth * weight);

  const locked = new Set<number>();
  const widths = new Array<number>(count).fill(0);

  while (locked.size < count) {
    const remainingWidth = availableWidth - locked.size * minimumWidth;
    const unlockedWeight = weights.reduce((sum, weight, index) => (locked.has(index) ? sum : sum + weight), 0);
    let newlyLocked = false;

    for (let index = 0; index < count; index += 1) {
      if (locked.has(index)) continue;
      const share = unlockedWeight > 0 ? (weights[index] ?? 0) / unlockedWeight : 1 / (count - locked.size);
      const candidate = remainingWidth * share;
      if (candidate < minimumWidth) {
        locked.add(index);
        widths[index] = minimumWidth;
        newlyLocked = true;
      } else {
        widths[index] = candidate;
      }
    }
    if (!newlyLocked) break;
  }

  return widths;
};

const selectVisibleHorizontal = (
  children: ReadonlyArray<Arrangement>,
  weights: ReadonlyArray<number>,
  isShown: (child: Arrangement) => boolean,
  recency: ReadonlyArray<string>,
  availableWidth: number,
  minimumWidth: number,
): { readonly foldedIds: ReadonlyArray<string>; readonly surviving: ReadonlyArray<IndexedChild> } => {
  const indexed: IndexedChild[] = children
    .map((child, originalIndex) => ({ child, originalIndex, weight: weights[originalIndex] ?? 1 }))
    .filter((item) => isShown(item.child));
  const maxVisible = Math.max(1, Math.floor(availableWidth / minimumWidth));
  if (indexed.length <= maxVisible) return { foldedIds: [], surviving: indexed };

  const rankedForFold = [...indexed].sort((left, right) => {
    const scoreDelta = recencyScoreOf(left.child, recency) - recencyScoreOf(right.child, recency);
    // When recency ties, fold rightmost children first so the primary leftmost pane stays visible.
    return scoreDelta !== 0 ? scoreDelta : right.originalIndex - left.originalIndex;
  });

  const victims = rankedForFold.slice(0, indexed.length - maxVisible);
  const foldedSet = new Set(victims.map((item) => item.originalIndex));
  const foldedIds = victims.flatMap((item) => paneIdsOf(item.child));
  return { foldedIds, surviving: indexed.filter((item) => !foldedSet.has(item.originalIndex)) };
};

type WalkCollector = {
  readonly dividers: SplitDivider[];
  /** Panes the owner folded: laid out as absent, while paths and divider indexes stay those of the whole tree. */
  readonly excluded: ReadonlySet<string>;
  readonly folded: string[];
  readonly minimumWidth: number;
  readonly recency: ReadonlyArray<string>;
  readonly slots: PaneSlot[];
};

const walkLayout = (node: Arrangement, rect: Rect, path: ReadonlyArray<number>, collector: WalkCollector): void => {
  if (node._tag === "Leaf") {
    collector.slots.push({ height: rect.height, paneId: node.paneId, width: rect.width, x: rect.x, y: rect.y });
    return;
  }

  const isShown = (child: Arrangement) => paneIdsOf(child).some((paneId) => !collector.excluded.has(paneId));

  if (node.axis === "horizontal") {
    const { foldedIds, surviving } = selectVisibleHorizontal(
      node.children,
      node.weights,
      isShown,
      collector.recency,
      rect.width,
      collector.minimumWidth,
    );
    collector.folded.push(...foldedIds);
    const widths = distributeHorizontalWidths(rect.width, normalizeRawWeights(surviving), collector.minimumWidth);
    let cursorX = rect.x;

    for (let index = 0; index < surviving.length; index += 1) {
      const item = surviving[index];
      const childWidth = widths[index] ?? 0;
      if (item === undefined) continue;
      walkLayout(
        item.child,
        { height: rect.height, width: childWidth, x: cursorX, y: rect.y },
        [...path, item.originalIndex],
        collector,
      );
      cursorX += childWidth;
      const nextItem = surviving[index + 1];
      if (nextItem !== undefined && nextItem.originalIndex === item.originalIndex + 1) {
        const pairWidth = childWidth + (widths[index + 1] ?? 0);
        collector.dividers.push({
          axis: "horizontal",
          dividerIndex: item.originalIndex,
          firstFraction: rect.width > 0 ? childWidth / rect.width : 0,
          height: rect.height,
          pairFraction: rect.width > 0 ? pairWidth / rect.width : 0,
          path,
          splitSize: rect.width,
          weights: node.weights,
          width: 0,
          x: cursorX,
          y: rect.y,
        });
      }
    }
    return;
  }

  const indexed: IndexedChild[] = node.children
    .map((child, originalIndex) => ({ child, originalIndex, weight: node.weights[originalIndex] ?? 1 }))
    .filter((item) => isShown(item.child));
  const normalizedWeights = normalizeRawWeights(indexed);
  let cursorY = rect.y;

  for (let index = 0; index < indexed.length; index += 1) {
    const item = indexed[index];
    const childHeight = rect.height * (normalizedWeights[index] ?? 0);
    if (item === undefined) continue;
    walkLayout(
      item.child,
      { height: childHeight, width: rect.width, x: rect.x, y: cursorY },
      [...path, item.originalIndex],
      collector,
    );
    cursorY += childHeight;
    const nextItem = indexed[index + 1];
    if (nextItem !== undefined && nextItem.originalIndex === item.originalIndex + 1) {
      const first = normalizedWeights[index] ?? 0;
      collector.dividers.push({
        axis: "vertical",
        dividerIndex: item.originalIndex,
        firstFraction: first,
        height: 0,
        pairFraction: first + (normalizedWeights[index + 1] ?? 0),
        path,
        splitSize: rect.height,
        weights: node.weights,
        width: rect.width,
        x: rect.x,
        y: cursorY,
      });
    }
  }
};

/**
 * Computes visible pane slots, folded pane identifiers, and split dividers for an arrangement. Panes in `excluded`, folded
 * by the owner, take no space; the divider paths and indexes still name the whole tree, so a resize lands where it shows.
 */
export const layoutWithDividersOf = (
  tree: Arrangement,
  recency: ReadonlyArray<string>,
  bounds: LayoutBounds,
  minimumWidth = minPaneWidth,
  excluded: ReadonlySet<string> = new Set(),
): LayoutWithDividers => {
  const collector: WalkCollector = {
    dividers: [],
    excluded,
    folded: [],
    minimumWidth: minimumWidth > 0 ? minimumWidth : minPaneWidth,
    recency,
    slots: [],
  };
  walkLayout(tree, { height: Math.max(0, bounds.height), width: Math.max(0, bounds.width), x: 0, y: 0 }, [], collector);
  return { dividers: collector.dividers, folded: collector.folded, slots: collector.slots };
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

const splitAt = (tree: Arrangement, path: ReadonlyArray<number>): Arrangement | undefined =>
  path.reduce<Arrangement | undefined>(
    (node, index) => (node === undefined || node._tag === "Leaf" ? undefined : node.children[index]),
    tree,
  );

/**
 * The stored weight `resizeSplit` takes for a boundary dragged to `firstFraction` of the split as shown. The pair beside
 * the divider keeps its stored total and divides it as the drag divides its displayed width, so a pane held at its
 * minimum width moves with the pointer from the first pixel.
 */
export const storedRatioOf = (tree: Arrangement, divider: SplitDivider, firstFraction: number): number => {
  const node = splitAt(tree, divider.path);
  if (node === undefined || node._tag === "Leaf" || divider.pairFraction <= 0) return Number.NaN;
  const total = node.weights.reduce((sum, weight) => sum + (weight > 0 && Number.isFinite(weight) ? weight : 0), 0);
  const weightOf = (index: number) => (total > 0 ? (node.weights[index] ?? 0) / total : 1 / node.children.length);
  const pairWeight = weightOf(divider.dividerIndex) + weightOf(divider.dividerIndex + 1);
  const share = Math.min(1, Math.max(0, firstFraction / divider.pairFraction));
  return pairWeight * share;
};
