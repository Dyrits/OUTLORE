/** Axis along which a split divides its available space. */
export type SplitAxis = "horizontal" | "vertical";

/** Pane edge onto which another pane can be dropped. */
export type DropEdge = "left" | "right" | "top" | "bottom";

/** Leaf node representing one open conversation pane. */
export type LeafArrangement = { readonly _tag: "Leaf"; readonly paneId: string };

/** Split node dividing its bounds among two or more child arrangements. */
export type SplitArrangement = {
  readonly _tag: "Split";
  readonly axis: SplitAxis;
  readonly children: ReadonlyArray<Arrangement>;
  readonly weights: ReadonlyArray<number>;
};

/** Recursive 2D split tree describing the open panes of one quest. */
export type Arrangement = LeafArrangement | SplitArrangement;

/** Maximum number of panes any horizontal cut may cross. */
export const maxColumns = 4;

/** Maximum number of panes any vertical cut may cross. */
export const maxRows = 2;

/** Maximum total number of panes in one quest arrangement. */
export const maxPanes = 8;

/** Minimum width in pixels for a visible pane before LRU folding kicks in. */
export const minPaneWidth = 380;

/** Minimum normalized weight fraction retained by each child of a split. */
export const minSplitWeight = 0.1;

const edgeSpecs = {
  bottom: { axis: "vertical", isBefore: false },
  left: { axis: "horizontal", isBefore: true },
  right: { axis: "horizontal", isBefore: false },
  top: { axis: "vertical", isBefore: true },
} as const satisfies Record<DropEdge, { readonly axis: SplitAxis; readonly isBefore: boolean }>;

/** Creates a leaf arrangement for one pane identifier. */
export const leafOf = (paneId: string): LeafArrangement => ({ _tag: "Leaf", paneId });

/** Lists every pane identifier in the arrangement in left-to-right, top-to-bottom order. */
export const paneIdsOf = (tree: Arrangement): ReadonlyArray<string> =>
  tree._tag === "Leaf" ? [tree.paneId] : tree.children.flatMap((child) => paneIdsOf(child));

/** Counts the maximum number of panes crossed by a cut along the given axis. */
export const countAxisSpan = (tree: Arrangement, axis: SplitAxis): number => {
  if (tree._tag === "Leaf") return 1;
  if (tree.axis === axis) {
    return tree.children.reduce((total, child) => total + countAxisSpan(child, axis), 0);
  }
  return tree.children.reduce((widest, child) => Math.max(widest, countAxisSpan(child, axis)), 0);
};

/** Weights for `count` children, each missing or invalid weight read as 1, scaled to sum to 1. */
export const normalizeWeights = (rawWeights: ReadonlyArray<number>, count: number): ReadonlyArray<number> => {
  if (count === 0) return [];
  const safe = Array.from({ length: count }, (_unused, index) => {
    const value = rawWeights[index];
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 1;
  });
  const sum = safe.reduce((total, weight) => total + weight, 0);
  return safe.map((weight) => weight / sum);
};

/** Collapses single-child splits, flattens same-axis nested splits, and normalizes weights to sum to 1. */
export const normalizeArrangement = (tree: Arrangement): Arrangement => {
  if (tree._tag === "Leaf") return tree;
  const normalizedChildren = tree.children.map((child) => normalizeArrangement(child));
  const baseWeights = normalizeWeights(tree.weights, normalizedChildren.length);
  const flatChildren: Arrangement[] = [];
  const flatWeights: number[] = [];

  for (let index = 0; index < normalizedChildren.length; index += 1) {
    const child = normalizedChildren[index];
    const parentWeight = baseWeights[index] ?? 1;
    if (child === undefined) continue;
    if (child._tag === "Split" && child.axis === tree.axis) {
      const nestedWeights = normalizeWeights(child.weights, child.children.length);
      for (let nestedIndex = 0; nestedIndex < child.children.length; nestedIndex += 1) {
        const grandchild = child.children[nestedIndex];
        if (grandchild === undefined) continue;
        flatChildren.push(grandchild);
        flatWeights.push(parentWeight * (nestedWeights[nestedIndex] ?? 1));
      }
    } else {
      flatChildren.push(child);
      flatWeights.push(parentWeight);
    }
  }

  const soleChild = flatChildren[0];
  if (flatChildren.length === 1 && soleChild !== undefined) return soleChild;
  return {
    _tag: "Split",
    axis: tree.axis,
    children: flatChildren,
    weights: normalizeWeights(flatWeights, flatChildren.length),
  };
};

const isWithinLimits = (tree: Arrangement): boolean =>
  paneIdsOf(tree).length <= maxPanes &&
  countAxisSpan(tree, "horizontal") <= maxColumns &&
  countAxisSpan(tree, "vertical") <= maxRows;

/** Whether a tree keeps to 4 columns, 2 rows and 8 panes and opens each pane once, as every stored tree must. */
export const isValidArrangement = (tree: Arrangement): boolean => {
  const paneIds = paneIdsOf(tree);
  return isWithinLimits(tree) && new Set(paneIds).size === paneIds.length;
};

const replaceLeaf = (
  tree: Arrangement,
  targetPaneId: string,
  replacement: Arrangement,
): { readonly isFound: boolean; readonly tree: Arrangement } => {
  if (tree._tag === "Leaf") {
    return tree.paneId === targetPaneId ? { isFound: true, tree: replacement } : { isFound: false, tree };
  }
  let isFound = false;
  const nextChildren = tree.children.map((child) => {
    if (isFound) return child;
    const result = replaceLeaf(child, targetPaneId, replacement);
    if (result.isFound) isFound = true;
    return result.tree;
  });
  return isFound ? { isFound: true, tree: { ...tree, children: nextChildren } } : { isFound: false, tree };
};

const insertRelativeTo = (
  tree: Arrangement,
  sourcePaneId: string,
  newPaneId: string,
  axis: SplitAxis,
  isBefore: boolean,
): Arrangement => {
  if (paneIdsOf(tree).includes(newPaneId)) return tree;
  const pair: ReadonlyArray<Arrangement> = isBefore
    ? [leafOf(newPaneId), leafOf(sourcePaneId)]
    : [leafOf(sourcePaneId), leafOf(newPaneId)];
  const replaced = replaceLeaf(tree, sourcePaneId, { _tag: "Split", axis, children: pair, weights: [0.5, 0.5] });
  if (!replaced.isFound) return tree;
  const normalized = normalizeArrangement(replaced.tree);
  return isWithinLimits(normalized) ? normalized : tree;
};

const filterLeaves = (tree: Arrangement, keepPane: (paneId: string) => boolean): Arrangement | null => {
  if (tree._tag === "Leaf") return keepPane(tree.paneId) ? tree : null;
  const keptChildren: Arrangement[] = [];
  const keptWeights: number[] = [];
  for (let index = 0; index < tree.children.length; index += 1) {
    const child = tree.children[index];
    if (child === undefined) continue;
    const pruned = filterLeaves(child, keepPane);
    if (pruned !== null) {
      keptChildren.push(pruned);
      keptWeights.push(tree.weights[index] ?? 1);
    }
  }
  if (keptChildren.length === 0) return null;
  const soleChild = keptChildren[0];
  if (keptChildren.length === 1 && soleChild !== undefined) return soleChild;
  return normalizeArrangement({ _tag: "Split", axis: tree.axis, children: keptChildren, weights: keptWeights });
};

/** Opens a new pane to the right of the source pane while enforcing the 4x2 and 8-pane limits. */
export const openPane = (tree: Arrangement, sourcePaneId: string, newPaneId: string): Arrangement =>
  insertRelativeTo(tree, sourcePaneId, newPaneId, "horizontal", false);

/** Splits vertically below the source pane while enforcing the 4x2 and 8-pane limits. */
export const splitDown = (tree: Arrangement, sourcePaneId: string, newPaneId: string): Arrangement =>
  insertRelativeTo(tree, sourcePaneId, newPaneId, "vertical", false);

/** Puts a new pane in the place of an open one, keeping the shape; unchanged when the target is absent or the pane is open. */
export const replacePane = (tree: Arrangement, targetPaneId: string, newPaneId: string): Arrangement =>
  paneIdsOf(tree).includes(newPaneId) ? tree : replaceLeaf(tree, targetPaneId, leafOf(newPaneId)).tree;

/** Removes one pane from the tree and collapses any single-child split, returning null when empty. */
export const closePane = (tree: Arrangement, paneId: string): Arrangement | null =>
  filterLeaves(tree, (candidate) => candidate !== paneId);

/** Moves a pane to the given edge of a target pane, collapsing empty splits and respecting 4x2 limits. */
export const dropOnEdge = (
  tree: Arrangement,
  draggedPaneId: string,
  targetPaneId: string,
  edge: DropEdge,
): Arrangement => {
  if (draggedPaneId === targetPaneId) return tree;
  const currentIds = paneIdsOf(tree);
  if (!currentIds.includes(targetPaneId)) return tree;
  const baseTree = currentIds.includes(draggedPaneId) ? closePane(tree, draggedPaneId) : tree;
  if (baseTree === null) return tree;
  const spec = edgeSpecs[edge];
  const candidate = insertRelativeTo(baseTree, targetPaneId, draggedPaneId, spec.axis, spec.isBefore);
  return paneIdsOf(candidate).includes(draggedPaneId) ? candidate : tree;
};

/** Updates adjacent split weights at the given path while clamping each child to at least 0.1. */
export const resizeSplit = (
  tree: Arrangement,
  splitPath: ReadonlyArray<number>,
  dividerIndex: number,
  nextRatio: number,
): Arrangement => {
  if (!Number.isFinite(nextRatio) || tree._tag === "Leaf") return tree;
  const [headIndex, ...restPath] = splitPath;
  if (headIndex !== undefined) {
    const targetChild = tree.children[headIndex];
    if (targetChild === undefined) return tree;
    const updatedChild = resizeSplit(targetChild, restPath, dividerIndex, nextRatio);
    if (updatedChild === targetChild) return tree;
    return { ...tree, children: tree.children.map((child, index) => (index === headIndex ? updatedChild : child)) };
  }

  if (dividerIndex < 0 || dividerIndex >= tree.children.length - 1) return tree;
  const normalizedWeights = normalizeWeights(tree.weights, tree.children.length);
  const firstWeight = normalizedWeights[dividerIndex];
  const secondWeight = normalizedWeights[dividerIndex + 1];
  if (firstWeight === undefined || secondWeight === undefined) return tree;

  const pairTotal = firstWeight + secondWeight;
  const clampedFirst =
    pairTotal <= minSplitWeight * 2
      ? pairTotal / 2
      : Math.min(pairTotal - minSplitWeight, Math.max(minSplitWeight, nextRatio));
  const updatedWeights = normalizedWeights.map((weight, index) => {
    if (index === dividerIndex) return clampedFirst;
    if (index === dividerIndex + 1) return pairTotal - clampedFirst;
    return weight;
  });
  return { ...tree, weights: normalizeWeights(updatedWeights, updatedWeights.length) };
};

/** Removes every leaf not in the valid pane set and normalizes the surviving tree. */
export const pruneArrangement = (
  tree: Arrangement,
  validPaneIds: ReadonlySet<string> | ReadonlyArray<string>,
): Arrangement | null => {
  const validSet = validPaneIds instanceof Set ? validPaneIds : new Set(validPaneIds);
  return filterLeaves(tree, (paneId) => validSet.has(paneId));
};
