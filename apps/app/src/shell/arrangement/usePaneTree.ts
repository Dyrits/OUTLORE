import { useCallback, useMemo, useRef, useState } from "react";
import {
  type Arrangement,
  closePane,
  type DropEdge,
  dropOnEdge as dropPaneOnEdge,
  leafOf,
  minPaneWidth,
  openPane,
  paneIdsOf,
  resizeSplit,
  splitDown as splitPaneDown,
} from "./arrangement";
import {
  type LayoutBounds,
  type LayoutWithDividers,
  layoutWithDividersOf,
  type PaneSlot,
  type SplitDivider,
  storedRatioOf,
  touchRecency,
} from "./arrangementLayout";
import { type ArrangementStorage, loadArrangement, removeArrangement, saveArrangement } from "./arrangementStore";

/** Options configuring the quest pane tree hook and its backing persistence. */
export type UsePaneTreeOptions = {
  readonly bounds: LayoutBounds;
  readonly hostKey: string;
  readonly initialPaneId: string | null;
  readonly minimumWidth?: number;
  readonly questId: string;
  readonly storage?: ArrangementStorage;
  readonly validPaneIds?: ReadonlySet<string> | ReadonlyArray<string> | null;
};

/** Reactive pane tree state and actions exposed to the host layout. */
export type PaneTreeHandle = {
  readonly arrangement: Arrangement | null;
  readonly close: (paneId: string) => void;
  readonly dividers: ReadonlyArray<SplitDivider>;
  readonly dropOnEdge: (draggedPaneId: string, targetPaneId: string, edge: DropEdge) => void;
  readonly focus: (paneId: string) => void;
  readonly fold: (paneId: string) => void;
  readonly folded: ReadonlyArray<string>;
  readonly open: (sourcePaneId: string, newPaneId: string) => void;
  readonly recency: ReadonlyArray<string>;
  /** Moves a divider's boundary to `firstFraction` of its split as shown. */
  readonly resize: (divider: SplitDivider, firstFraction: number) => void;
  readonly reveal: (paneId: string) => void;
  readonly slots: ReadonlyArray<PaneSlot>;
  readonly splitDown: (sourcePaneId: string, newPaneId: string) => void;
};

type PaneTreeState = {
  readonly arrangement: Arrangement | null;
  readonly explicitlyFolded: ReadonlyArray<string>;
  readonly recency: ReadonlyArray<string>;
};

type ScopedState = PaneTreeState & { readonly scopeKey: string };

/** The panes still folded after a close: none when every pane left would be folded, so the panes never all vanish. */
export const foldedAfterClose = (
  folded: ReadonlyArray<string>,
  arrangement: Arrangement | null,
): ReadonlyArray<string> => {
  const remaining = arrangement === null ? [] : paneIdsOf(arrangement);
  const kept = folded.filter((paneId) => remaining.includes(paneId));
  return kept.length === remaining.length ? [] : kept;
};

/** The state for a host and quest: the current one when it is theirs, else the one loaded for them. */
export const stateForScope = (current: ScopedState, scopeKey: string, load: () => PaneTreeState): ScopedState =>
  current.scopeKey === scopeKey ? current : { ...load(), scopeKey };

const initialStateFor = (
  hostKey: string,
  questId: string,
  initialPaneId: string | null,
  validPaneIds: ReadonlySet<string> | ReadonlyArray<string> | null,
  storage: ArrangementStorage | undefined,
): PaneTreeState => {
  const loaded = loadArrangement(hostKey, questId, validPaneIds, storage);
  if (loaded !== null) return { arrangement: loaded.arrangement, explicitlyFolded: [], recency: loaded.recency };
  if (initialPaneId !== null)
    return { arrangement: leafOf(initialPaneId), explicitlyFolded: [], recency: [initialPaneId] };
  return { arrangement: null, explicitlyFolded: [], recency: [] };
};

const computePaneLayout = (state: PaneTreeState, bounds: LayoutBounds, minimumWidth: number): LayoutWithDividers => {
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

/** Manages one quest's split tree, LRU recency, folding, and versioned arrangement persistence. */
export function usePaneTree({
  bounds,
  hostKey,
  initialPaneId,
  minimumWidth = minPaneWidth,
  questId,
  storage,
  validPaneIds = null,
}: UsePaneTreeOptions): PaneTreeHandle {
  const validPaneIdsRef = useRef(validPaneIds);
  validPaneIdsRef.current = validPaneIds;

  // The state belongs to one host and quest; on a change the new scope's state is shown in the same render, so no
  // mutation can save a layout of the previous scope under the new one.
  const scopeKey = `${hostKey}\u0000${questId}`;
  const [storedState, setState] = useState<ScopedState>(() => ({
    ...initialStateFor(hostKey, questId, initialPaneId, validPaneIds, storage),
    scopeKey,
  }));
  const state = stateForScope(storedState, scopeKey, () =>
    initialStateFor(hostKey, questId, initialPaneId, validPaneIdsRef.current, storage),
  );
  if (state !== storedState) setState(state);

  const applyMutation = useCallback(
    (updater: (current: PaneTreeState) => PaneTreeState) => {
      setState((current) => {
        if (current.scopeKey !== scopeKey) return current;
        const changed = updater(current);
        if (changed === current) return current;
        const next = { ...changed, scopeKey };
        if (next.arrangement === null) {
          removeArrangement(hostKey, questId, storage);
        } else {
          saveArrangement(hostKey, questId, next.arrangement, next.recency, storage);
        }
        return next;
      });
    },
    [hostKey, questId, scopeKey, storage],
  );

  const open = useCallback(
    (sourcePaneId: string, newPaneId: string) => {
      applyMutation((current) => ({
        arrangement:
          current.arrangement === null ? leafOf(newPaneId) : openPane(current.arrangement, sourcePaneId, newPaneId),
        explicitlyFolded: current.explicitlyFolded.filter((paneId) => paneId !== newPaneId),
        recency: touchRecency(current.recency, newPaneId),
      }));
    },
    [applyMutation],
  );

  const splitDown = useCallback(
    (sourcePaneId: string, newPaneId: string) => {
      applyMutation((current) => ({
        arrangement:
          current.arrangement === null
            ? leafOf(newPaneId)
            : splitPaneDown(current.arrangement, sourcePaneId, newPaneId),
        explicitlyFolded: current.explicitlyFolded.filter((paneId) => paneId !== newPaneId),
        recency: touchRecency(current.recency, newPaneId),
      }));
    },
    [applyMutation],
  );

  const dropOnEdge = useCallback(
    (draggedPaneId: string, targetPaneId: string, edge: DropEdge) => {
      applyMutation((current) => {
        if (current.arrangement === null) return current;
        const nextArrangement = dropPaneOnEdge(current.arrangement, draggedPaneId, targetPaneId, edge);
        if (nextArrangement === current.arrangement) return current;
        return {
          arrangement: nextArrangement,
          explicitlyFolded: current.explicitlyFolded.filter((paneId) => paneId !== draggedPaneId),
          recency: touchRecency(current.recency, draggedPaneId),
        };
      });
    },
    [applyMutation],
  );

  const close = useCallback(
    (paneId: string) => {
      applyMutation((current) => {
        if (current.arrangement === null) return current;
        const arrangement = closePane(current.arrangement, paneId);
        return {
          arrangement,
          explicitlyFolded: foldedAfterClose(current.explicitlyFolded, arrangement),
          recency: current.recency.filter((entry) => entry !== paneId),
        };
      });
    },
    [applyMutation],
  );

  const fold = useCallback((paneId: string) => {
    setState((current) => {
      if (current.arrangement === null) return current;
      const allIds = paneIdsOf(current.arrangement);
      if (!allIds.includes(paneId) || current.explicitlyFolded.includes(paneId)) return current;
      const remaining = allIds.filter((id) => id !== paneId && !current.explicitlyFolded.includes(id));
      return remaining.length === 0 ? current : { ...current, explicitlyFolded: [...current.explicitlyFolded, paneId] };
    });
  }, []);

  const activatePane = useCallback(
    (paneId: string) => {
      applyMutation((current) => {
        if (current.arrangement === null || !paneIdsOf(current.arrangement).includes(paneId)) return current;
        return {
          arrangement: current.arrangement,
          explicitlyFolded: current.explicitlyFolded.filter((entry) => entry !== paneId),
          recency: touchRecency(current.recency, paneId),
        };
      });
    },
    [applyMutation],
  );

  const resize = useCallback(
    (divider: SplitDivider, firstFraction: number) => {
      applyMutation((current) => {
        if (current.arrangement === null) return current;
        const nextRatio = storedRatioOf(current.arrangement, divider, firstFraction);
        const nextArrangement = resizeSplit(current.arrangement, divider.path, divider.dividerIndex, nextRatio);
        return nextArrangement === current.arrangement ? current : { ...current, arrangement: nextArrangement };
      });
    },
    [applyMutation],
  );

  const computed = useMemo(() => computePaneLayout(state, bounds, minimumWidth), [bounds, minimumWidth, state]);

  return {
    arrangement: state.arrangement,
    close,
    dividers: computed.dividers,
    dropOnEdge,
    focus: activatePane,
    fold,
    folded: computed.folded,
    open,
    recency: state.recency,
    resize,
    reveal: activatePane,
    slots: computed.slots,
    splitDown,
  };
}
