import { type Arrangement, openPane, paneIdsOf, replacePane, splitDown } from "./arrangement";

/** Where an opened pane went: right of its source, below a pane, in a free slot beside another pane, in place of the least recently used pane, or nowhere because it was open already. */
export type OpenPlacement = "right" | "below" | "elsewhere" | "replaced" | "present";

/** The tree after opening a pane, where the pane went, and the pane it replaced, if any. */
export type OpenResult = {
  readonly placement: OpenPlacement;
  readonly replacedPaneId: string | null;
  readonly tree: Arrangement;
};

/** Open panes from least to most recently used; a pane never focused counts as the oldest. */
export const panesByRecencyOf = (tree: Arrangement, recency: ReadonlyArray<string>): ReadonlyArray<string> => {
  const order = paneIdsOf(tree);
  return [...order].sort((current, next) => {
    const delta = recency.lastIndexOf(current) - recency.lastIndexOf(next);
    // Among panes of equal recency the rightmost goes first, so the leftmost primary pane stays longest.
    return delta !== 0 ? delta : order.indexOf(next) - order.indexOf(current);
  });
};

/**
 * Opens a pane to the right of its source; at the 4-column limit it takes a free slot, below the source when it can,
 * and with all 8 slots full the place of the least recently used pane other than the source (owner default D4, 2026-12-02).
 */
export const openPaneOf = (
  tree: Arrangement,
  recency: ReadonlyArray<string>,
  sourcePaneId: string,
  newPaneId: string,
): OpenResult => {
  if (paneIdsOf(tree).includes(newPaneId)) return { placement: "present", replacedPaneId: null, tree };
  const beside = openPane(tree, sourcePaneId, newPaneId);
  if (beside !== tree) return { placement: "right", replacedPaneId: null, tree: beside };

  const byRecency = panesByRecencyOf(tree, recency);
  const hosts = [sourcePaneId, ...byRecency.filter((paneId) => paneId !== sourcePaneId)];
  for (const host of hosts) {
    const below = splitDown(tree, host, newPaneId);
    if (below !== tree) return { placement: "below", replacedPaneId: null, tree: below };
  }
  // A row split under several columns leaves its free slot where no pane can split below: only beside one of its own.
  for (const host of hosts) {
    const elsewhere = openPane(tree, host, newPaneId);
    if (elsewhere !== tree) return { placement: "elsewhere", replacedPaneId: null, tree: elsewhere };
  }

  const replaced = byRecency.find((paneId) => paneId !== sourcePaneId) ?? byRecency[0] ?? null;
  if (replaced === null) return { placement: "present", replacedPaneId: null, tree };
  return { placement: "replaced", replacedPaneId: replaced, tree: replacePane(tree, replaced, newPaneId) };
};
