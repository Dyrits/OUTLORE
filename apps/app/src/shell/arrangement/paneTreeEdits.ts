import {
  type Arrangement,
  countAxisSpan,
  type DropEdge,
  dropOnEdge,
  isValidArrangement,
  leafOf,
  normalizeArrangement,
  paneIdsOf,
  replacePane,
} from "./arrangement";
import { touchRecency } from "./arrangementLayout";
import type { SavedArrangement } from "./arrangementRecord";
import { closedStateOf, initialPaneTreeStateOf, type PaneTreeState } from "./paneTreeState";

const withoutPane = (paneIds: ReadonlyArray<string>, paneId: string) => paneIds.filter((entry) => entry !== paneId);

/**
 * The state with one pane in the place of another, so a new errand takes the place of its starter; when the new pane is
 * open already, the target closes and the open one is focused.
 */
export const replacedStateOf = (state: PaneTreeState, targetPaneId: string, newPaneId: string): PaneTreeState => {
  if (state.arrangement === null || !paneIdsOf(state.arrangement).includes(targetPaneId)) return state;
  if (targetPaneId === newPaneId) return state;
  if (paneIdsOf(state.arrangement).includes(newPaneId)) {
    const closed = closedStateOf(state, targetPaneId);
    return {
      ...closed,
      explicitlyFolded: withoutPane(closed.explicitlyFolded, newPaneId),
      recency: touchRecency(closed.recency, newPaneId),
    };
  }
  return {
    arrangement: replacePane(state.arrangement, targetPaneId, newPaneId),
    explicitlyFolded: withoutPane(withoutPane(state.explicitlyFolded, targetPaneId), newPaneId),
    recency: touchRecency(withoutPane(state.recency, targetPaneId), newPaneId),
  };
};

const evenedOf = (tree: Arrangement): Arrangement =>
  tree._tag === "Leaf" ? tree : { ...tree, children: tree.children.map(evenedOf), weights: tree.children.map(() => 1) };

/** The state with every split shared equally again, panes and folds kept as they are. */
export const equalizedStateOf = (state: PaneTreeState): PaneTreeState =>
  state.arrangement === null ? state : { ...state, arrangement: normalizeArrangement(evenedOf(state.arrangement)) };

/** The state with every other pane folded to its notch, so one pane fills the window; the notches bring the others back. */
export const expandedStateOf = (state: PaneTreeState, paneId: string): PaneTreeState => {
  if (state.arrangement === null) return state;
  const others = paneIdsOf(state.arrangement).filter((entry) => entry !== paneId);
  if (others.length === 0 || others.length === paneIdsOf(state.arrangement).length) return state;
  return { ...state, explicitlyFolded: others, recency: touchRecency(state.recency, paneId) };
};

/** The tree a quest opens with when the owner has not arranged it: its first pane alone, or right of a pane kept open. */
export const firstStateOf = (firstPaneId: string, keptPaneId: string | null): PaneTreeState =>
  withKeptPaneOf({ arrangement: leafOf(firstPaneId), explicitlyFolded: [], recency: [firstPaneId] }, keptPaneId);

/**
 * The state with a pane the owner had open, the Outpost's channel, standing left of the others: unchanged when it is
 * there already or the 4x2 limits leave it no column.
 */
export const withKeptPaneOf = (state: PaneTreeState, keptPaneId: string | null): PaneTreeState => {
  if (state.arrangement === null || keptPaneId === null) return state;
  if (paneIdsOf(state.arrangement).includes(keptPaneId)) return state;
  const arrangement = normalizeArrangement({
    _tag: "Split",
    axis: "horizontal",
    children: [leafOf(keptPaneId), state.arrangement],
    weights: [1, countAxisSpan(state.arrangement, "horizontal")],
  });
  if (!isValidArrangement(arrangement)) return state;
  return { ...state, arrangement, recency: [keptPaneId, ...state.recency] };
};

/** The state with a pane opened left of every row, as the pane in use; unchanged when no column is free for it. */
export const openedBesideStateOf = (state: PaneTreeState, paneId: string): PaneTreeState => {
  const beside = withKeptPaneOf(state, paneId);
  return beside === state ? state : { ...beside, recency: touchRecency(beside.recency, paneId) };
};

/** Whether a pane can open left of every row of a tree. */
export const canOpenBesideOf = (tree: Arrangement | null, paneId: string): boolean => {
  const state: PaneTreeState = { arrangement: tree, explicitlyFolded: [], recency: [] };
  return openedBesideStateOf(state, paneId) !== state;
};

/**
 * The state a quest opens with: its saved Arrangement when the device has one, else its first pane, else nothing until
 * that pane is known; either way the pane kept open stands beside it.
 */
export const firstOpenedStateOf = (
  saved: SavedArrangement | null,
  initialPaneId: string | null,
  keptPaneId: string | null,
): PaneTreeState => {
  if (saved !== null) return withKeptPaneOf(initialPaneTreeStateOf(saved, initialPaneId), keptPaneId);
  return initialPaneId === null
    ? { arrangement: null, explicitlyFolded: [], recency: [] }
    : firstStateOf(initialPaneId, keptPaneId);
};

/**
 * Whether dropping a pane on an edge of another keeps the 4x2 limits, as the pane menu offers the split; a pane not
 * open yet is inserted, one already open is moved, and either way the tree answers.
 */
export const canDropOnEdgeOf = (
  tree: Arrangement | null,
  draggedPaneId: string,
  targetPaneId: string,
  edge: DropEdge,
): boolean => (tree === null ? false : dropOnEdge(tree, draggedPaneId, targetPaneId, edge) !== tree);
