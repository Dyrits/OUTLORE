import {
  type Arrangement,
  closePane,
  type DropEdge,
  dropOnEdge,
  leafOf,
  paneIdsOf,
  pruneArrangement,
  splitDown,
} from "./arrangement";
import {
  type LayoutBounds,
  type LayoutWithDividers,
  layoutWithDividersOf,
  type SplitDivider,
  touchRecency,
} from "./arrangementLayout";
import { type OpenResult, openPaneOf } from "./arrangementOpening";
import type { SavedArrangement } from "./arrangementRecord";
import { resizedWeightsOf, setSplitWeights } from "./arrangementResize";

/** One quest's open panes: the split tree, the pane recency, and the panes the owner folded. */
export type PaneTreeState = {
  readonly arrangement: Arrangement | null;
  readonly explicitlyFolded: ReadonlyArray<string>;
  readonly recency: ReadonlyArray<string>;
};

/** How a pane tree state change should be saved: not saved, written at once, or debounced until a drag pauses or ends. */
export type PersistMode = "none" | "immediate" | "debounced";

/** The pane state of one host and quest, with a count of the owner's changes since it was loaded. */
export type ScopedPaneTreeState = PaneTreeState & {
  readonly persistMode: PersistMode;
  /** Zero when loaded; each change the owner makes adds one, and only a changed state is saved. */
  readonly revision: number;
  readonly scopeKey: string;
};

/** The state a quest opens with: its saved Arrangement, else its first pane alone, else nothing. */
export const initialPaneTreeStateOf = (saved: SavedArrangement | null, initialPaneId: string | null): PaneTreeState => {
  if (saved !== null) return { arrangement: saved.arrangement, explicitlyFolded: saved.folded, recency: saved.recency };
  if (initialPaneId !== null)
    return { arrangement: leafOf(initialPaneId), explicitlyFolded: [], recency: [initialPaneId] };
  return { arrangement: null, explicitlyFolded: [], recency: [] };
};

/** The state for a host and quest: the current one when it is theirs, else the one loaded for them. */
export const stateForScope = (
  current: ScopedPaneTreeState,
  scopeKey: string,
  load: () => PaneTreeState,
): ScopedPaneTreeState =>
  current.scopeKey === scopeKey ? current : { ...load(), persistMode: "none", revision: 0, scopeKey };

/** The panes still folded after a close: none when every pane left would be folded, so the panes never all vanish. */
export const foldedAfterClose = (
  folded: ReadonlyArray<string>,
  arrangement: Arrangement | null,
): ReadonlyArray<string> => {
  const remaining = arrangement === null ? [] : paneIdsOf(arrangement);
  const kept = folded.filter((paneId) => remaining.includes(paneId));
  return kept.length === remaining.length ? [] : kept;
};

const withoutPane = (paneIds: ReadonlyArray<string>, paneId: string | null) =>
  paneIds.filter((entry) => entry !== paneId);

/** The state after opening a pane from a source, placed as `openPaneOf` decides, with where it went. */
export const openedStateOf = (
  state: PaneTreeState,
  sourcePaneId: string,
  newPaneId: string,
): { readonly result: OpenResult; readonly state: PaneTreeState } => {
  const result: OpenResult =
    state.arrangement === null
      ? { placement: "right", replacedPaneId: null, tree: leafOf(newPaneId) }
      : openPaneOf(state.arrangement, state.recency, sourcePaneId, newPaneId);
  const isNewest = state.recency[state.recency.length - 1] === newPaneId;
  if (result.placement === "present" && isNewest && !state.explicitlyFolded.includes(newPaneId)) {
    return { result, state };
  }
  const explicitlyFolded = withoutPane(withoutPane(state.explicitlyFolded, newPaneId), result.replacedPaneId);
  const recency = touchRecency(withoutPane(state.recency, result.replacedPaneId), newPaneId);
  return { result, state: { arrangement: result.tree, explicitlyFolded, recency } };
};

/** The state after splitting a new pane below its source, unchanged at the 2-row or 8-pane limit. */
export const splitStateOf = (state: PaneTreeState, sourcePaneId: string, newPaneId: string): PaneTreeState => {
  if (state.arrangement === null) return { arrangement: leafOf(newPaneId), explicitlyFolded: [], recency: [newPaneId] };
  const arrangement = splitDown(state.arrangement, sourcePaneId, newPaneId);
  if (arrangement === state.arrangement) return state;
  return {
    arrangement,
    explicitlyFolded: withoutPane(state.explicitlyFolded, newPaneId),
    recency: touchRecency(state.recency, newPaneId),
  };
};

/** The state after dropping a pane on an edge of another, unchanged when the move breaks a limit. */
export const droppedStateOf = (
  state: PaneTreeState,
  draggedPaneId: string,
  targetPaneId: string,
  edge: DropEdge,
): PaneTreeState => {
  if (state.arrangement === null) return state;
  const arrangement = dropOnEdge(state.arrangement, draggedPaneId, targetPaneId, edge);
  if (arrangement === state.arrangement) return state;
  return {
    arrangement,
    explicitlyFolded: withoutPane(state.explicitlyFolded, draggedPaneId),
    recency: touchRecency(state.recency, draggedPaneId),
  };
};

/** The state after closing a pane. */
export const closedStateOf = (state: PaneTreeState, paneId: string): PaneTreeState => {
  if (state.arrangement === null || !paneIdsOf(state.arrangement).includes(paneId)) return state;
  const arrangement = closePane(state.arrangement, paneId);
  return {
    arrangement,
    explicitlyFolded: foldedAfterClose(state.explicitlyFolded, arrangement),
    recency: withoutPane(state.recency, paneId),
  };
};

/** The state after the owner folds a pane, unchanged when it would fold the last shown pane. */
export const foldedStateOf = (state: PaneTreeState, paneId: string): PaneTreeState => {
  if (state.arrangement === null) return state;
  const paneIds = paneIdsOf(state.arrangement);
  if (!paneIds.includes(paneId) || state.explicitlyFolded.includes(paneId)) return state;
  const remaining = paneIds.filter((entry) => entry !== paneId && !state.explicitlyFolded.includes(entry));
  return remaining.length === 0 ? state : { ...state, explicitlyFolded: [...state.explicitlyFolded, paneId] };
};

/** The state after focusing or revealing a pane: unfolded and the most recently used. */
export const focusedStateOf = (state: PaneTreeState, paneId: string): PaneTreeState => {
  if (state.arrangement === null || !paneIdsOf(state.arrangement).includes(paneId)) return state;
  const isNewest = state.recency[state.recency.length - 1] === paneId;
  if (isNewest && !state.explicitlyFolded.includes(paneId)) return state;
  return {
    ...state,
    explicitlyFolded: withoutPane(state.explicitlyFolded, paneId),
    recency: touchRecency(state.recency, paneId),
  };
};

/** The state after moving a divider's boundary to `firstFraction` of its split as shown. */
export const resizedStateOf = (state: PaneTreeState, divider: SplitDivider, firstFraction: number): PaneTreeState => {
  if (state.arrangement === null) return state;
  const nextWeights = resizedWeightsOf(state.arrangement, divider, firstFraction);
  if (nextWeights === null) return state;
  const arrangement = setSplitWeights(state.arrangement, divider.path, nextWeights);
  return arrangement === state.arrangement ? state : { ...state, arrangement };
};

/**
 * The state with only the listed panes, keeping the surviving shape; null means the list is unknown or still loading,
 * and nothing is dropped.
 */
export const prunedStateOf = (
  state: PaneTreeState,
  validPaneIds: ReadonlySet<string> | ReadonlyArray<string> | null,
): PaneTreeState => {
  if (validPaneIds === null || state.arrangement === null) return state;
  const arrangement = pruneArrangement(state.arrangement, validPaneIds);
  const before = paneIdsOf(state.arrangement);
  const after = arrangement === null ? [] : paneIdsOf(arrangement);
  if (after.length === before.length) return state;
  return {
    arrangement,
    explicitlyFolded: foldedAfterClose(state.explicitlyFolded, arrangement),
    recency: state.recency.filter((paneId) => after.includes(paneId)),
  };
};

/**
 * What a quest shows of the owner's state: without the panes a complete list lacks, which stay in the owner's state
 * until their next change, and with the first pane when a list lacks every saved pane of a quest just loaded.
 */
export const shownStateOf = (
  state: ScopedPaneTreeState,
  completePaneIds: ReadonlySet<string> | ReadonlyArray<string> | null,
  initialPaneId: string | null,
): ScopedPaneTreeState => {
  const pruned = prunedStateOf(state, completePaneIds);
  if (pruned === state) return state;
  const isEmptiedOnLoad = pruned.arrangement === null && state.revision === 0;
  const shown = isEmptiedOnLoad ? initialPaneTreeStateOf(null, initialPaneId) : pruned;
  return { ...shown, persistMode: state.persistMode, revision: state.revision, scopeKey: state.scopeKey };
};

/** Computes visible slots, combined folded panes, and split dividers from a pane tree state. */
export const paneLayoutOf = (state: PaneTreeState, bounds: LayoutBounds, minimumWidth: number): LayoutWithDividers => {
  if (state.arrangement === null) return { dividers: [], folded: [], slots: [] };
  const allIds = paneIdsOf(state.arrangement);
  const activeExplicitFolded = state.explicitlyFolded.filter((paneId) => allIds.includes(paneId));
  if (activeExplicitFolded.length === allIds.length) return { dividers: [], folded: allIds, slots: [] };
  // Folded panes are laid out as absent on the whole tree, so the dividers name the splits that `resize` changes.
  const layout = layoutWithDividersOf(
    state.arrangement,
    state.recency,
    bounds,
    minimumWidth,
    new Set(activeExplicitFolded),
  );
  const combinedFolded = [...activeExplicitFolded];
  for (const foldedId of layout.folded) {
    if (!combinedFolded.includes(foldedId)) combinedFolded.push(foldedId);
  }
  return { dividers: layout.dividers, folded: combinedFolded, slots: layout.slots };
};
