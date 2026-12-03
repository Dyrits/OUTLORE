import { type Arrangement, minSplitWeight, normalizeWeights, type SplitArrangement } from "./arrangement";
import type { SplitDivider } from "./arrangementLayout";

const findSplitAt = (tree: Arrangement, path: ReadonlyArray<number>): Arrangement | null =>
  path.reduce<Arrangement | null>(
    (node, index) => (node === null || node._tag === "Leaf" ? null : (node.children[index] ?? null)),
    tree,
  );

const updateSplitAt = (
  tree: Arrangement,
  splitPath: ReadonlyArray<number>,
  update: (node: SplitArrangement) => Arrangement,
): Arrangement => {
  if (tree._tag === "Leaf") return tree;
  const [headIndex, ...restPath] = splitPath;
  if (headIndex === undefined) return update(tree);
  const targetChild = tree.children[headIndex];
  if (targetChild === undefined) return tree;
  const updatedChild = updateSplitAt(targetChild, restPath, update);
  if (updatedChild === targetChild) return tree;
  return { ...tree, children: tree.children.map((child, index) => (index === headIndex ? updatedChild : child)) };
};

/** Replaces the weights of the split at the given path when every weight is finite and positive. */
export const setSplitWeights = (
  tree: Arrangement,
  splitPath: ReadonlyArray<number>,
  nextWeights: ReadonlyArray<number>,
): Arrangement =>
  updateSplitAt(tree, splitPath, (node) => {
    if (nextWeights.length !== node.children.length) return node;
    if (nextWeights.some((weight) => !Number.isFinite(weight) || weight <= 0)) return node;
    return { ...node, weights: normalizeWeights(nextWeights, nextWeights.length) };
  });

/** Updates adjacent split weights at the given path while clamping each child to at least 0.1. */
export const resizeSplit = (
  tree: Arrangement,
  splitPath: ReadonlyArray<number>,
  dividerIndex: number,
  nextRatio: number,
): Arrangement => {
  if (!Number.isFinite(nextRatio)) return tree;
  return updateSplitAt(tree, splitPath, (node) => {
    if (dividerIndex < 0 || dividerIndex >= node.children.length - 1) return node;
    const normalizedWeights = normalizeWeights(node.weights, node.children.length);
    const firstWeight = normalizedWeights[dividerIndex];
    const secondWeight = normalizedWeights[dividerIndex + 1];
    if (firstWeight === undefined || secondWeight === undefined) return node;
    const pairTotal = firstWeight + secondWeight;
    const clampedFirst =
      pairTotal <= minSplitWeight * 2
        ? pairTotal / 2
        : Math.min(pairTotal - minSplitWeight, Math.max(minSplitWeight, nextRatio));
    const updatedWeights = normalizedWeights.map((weight, index) =>
      index === dividerIndex ? clampedFirst : index === dividerIndex + 1 ? pairTotal - clampedFirst : weight,
    );
    return { ...node, weights: normalizeWeights(updatedWeights, updatedWeights.length) };
  });
};

const clampPairFirst = (
  desiredFirst: number,
  pairSize: number,
  firstFloor: number,
  secondFloor: number,
  minimumShareSize: number,
): number => {
  const minimumFirst = Math.max(firstFloor, minimumShareSize);
  const minimumSecond = Math.max(secondFloor, minimumShareSize);
  if (minimumFirst + minimumSecond <= pairSize) {
    return Math.min(pairSize - minimumSecond, Math.max(minimumFirst, desiredFirst));
  }
  if (firstFloor + secondFloor <= pairSize) {
    // Preserve pixel floors when they fit, keeping both children strictly positive.
    const floorSlack = pairSize - firstFloor - secondFloor;
    const safeFirst = firstFloor > 0 ? firstFloor : floorSlack * minSplitWeight;
    const safeSecond = secondFloor > 0 ? secondFloor : floorSlack * minSplitWeight;
    if (safeFirst + safeSecond <= pairSize) {
      return Math.min(pairSize - safeSecond, Math.max(safeFirst, desiredFirst));
    }
    return firstFloor + floorSlack / 2;
  }
  const fallbackMinimum = pairSize * minSplitWeight;
  return Math.min(pairSize - fallbackMinimum, Math.max(fallbackMinimum, desiredFirst));
};

/** Computes updated split weights after dragging a divider to `firstFraction` while keeping folded children's share intact. */
export const resizedWeightsOf = (
  tree: Arrangement,
  divider: SplitDivider,
  firstFraction: number,
): ReadonlyArray<number> | null => {
  const node = findSplitAt(tree, divider.path);
  if (node === null || node._tag === "Leaf") return null;
  if (!Number.isFinite(firstFraction) || divider.splitSize <= 0) return null;

  const visibleCount = divider.visibleIndices.length;
  if (
    visibleCount < 2 ||
    divider.visibleSizes.length !== visibleCount ||
    divider.visibleFloors.length !== visibleCount ||
    divider.visiblePairIndex < 0 ||
    divider.visiblePairIndex >= visibleCount - 1
  ) {
    return null;
  }

  const normalized = normalizeWeights(node.weights, node.children.length);
  let visibleWeightSum = 0;
  for (const childIndex of divider.visibleIndices) {
    if (!Number.isInteger(childIndex) || childIndex < 0 || childIndex >= node.children.length) return null;
    visibleWeightSum += normalized[childIndex] ?? 0;
  }
  if (visibleWeightSum <= 0) return null;

  const pairIndex = divider.visiblePairIndex;
  const firstSize = divider.visibleSizes[pairIndex];
  const secondSize = divider.visibleSizes[pairIndex + 1];
  const firstFloor = divider.visibleFloors[pairIndex];
  const secondFloor = divider.visibleFloors[pairIndex + 1];
  if (firstSize === undefined || secondSize === undefined || firstFloor === undefined || secondFloor === undefined) {
    return null;
  }

  const pairSize = firstSize + secondSize;
  if (pairSize <= 0) return null;
  const nextFirstSize = clampPairFirst(
    firstFraction * divider.splitSize,
    pairSize,
    firstFloor,
    secondFloor,
    divider.splitSize * minSplitWeight,
  );
  const nextSecondSize = pairSize - nextFirstSize;

  const nextWeights = [...normalized];
  for (let visiblePosition = 0; visiblePosition < visibleCount; visiblePosition += 1) {
    const childIndex = divider.visibleIndices[visiblePosition];
    const displayedSize =
      visiblePosition === pairIndex
        ? nextFirstSize
        : visiblePosition === pairIndex + 1
          ? nextSecondSize
          : divider.visibleSizes[visiblePosition];
    if (childIndex === undefined || displayedSize === undefined || displayedSize <= 0) return null;
    const weight = visibleWeightSum * (displayedSize / divider.splitSize);
    if (!Number.isFinite(weight) || weight <= 0) return null;
    nextWeights[childIndex] = weight;
  }
  return nextWeights;
};
