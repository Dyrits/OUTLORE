import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type Arrangement,
  closePane,
  type DropEdge,
  dropOnEdge as dropPaneOnEdge,
  leafOf,
  minPaneWidth,
  openPane,
  paneIdsOf,
  pruneArrangement,
  resizeSplit,
  splitDown as splitPaneDown,
} from "./arrangement";
import {
  type LayoutBounds,
  type LayoutWithDividers,
  layoutWithDividersOf,
  type PaneSlot,
  type SplitDivider,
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
  readonly resize: (splitPath: ReadonlyArray<number>, dividerIndex: number, nextRatio: number) => void;
  readonly reveal: (paneId: string) => void;
  readonly slots: ReadonlyArray<PaneSlot>;
  readonly splitDown: (sourcePaneId: string, newPaneId: string) => void;
};

type PaneTreeState = {
  readonly arrangement: Arrangement | null;
  readonly explicitlyFolded: ReadonlyArray<string>;
  readonly recency: ReadonlyArray<string>;
};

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
  const explicitSet = new Set(activeExplicitFolded);
  const visibleTree =
    activeExplicitFolded.length > 0
      ? pruneArrangement(
          state.arrangement,
          allIds.filter((paneId) => !explicitSet.has(paneId)),
        )
      : state.arrangement;
  if (visibleTree === null) return { dividers: [], folded: allIds, slots: [] };
  const layout = layoutWithDividersOf(visibleTree, state.recency, bounds, minimumWidth);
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

  const [state, setState] = useState<PaneTreeState>(() =>
    initialStateFor(hostKey, questId, initialPaneId, validPaneIds, storage),
  );

  // Reload the saved arrangement whenever the active host or quest changes.
  const scopeKey = `${hostKey}\u0000${questId}`;
  const loadedScopeRef = useRef(scopeKey);
  useEffect(() => {
    if (loadedScopeRef.current === scopeKey) return;
    loadedScopeRef.current = scopeKey;
    setState(initialStateFor(hostKey, questId, initialPaneId, validPaneIdsRef.current, storage));
  }, [hostKey, initialPaneId, questId, scopeKey, storage]);

  const applyMutation = useCallback(
    (updater: (current: PaneTreeState) => PaneTreeState) => {
      setState((current) => {
        const next = updater(current);
        if (next === current) return current;
        if (next.arrangement === null) {
          removeArrangement(hostKey, questId, storage);
        } else {
          saveArrangement(hostKey, questId, next.arrangement, next.recency, storage);
        }
        return next;
      });
    },
    [hostKey, questId, storage],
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
        return {
          arrangement: closePane(current.arrangement, paneId),
          explicitlyFolded: current.explicitlyFolded.filter((entry) => entry !== paneId),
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
    (splitPath: ReadonlyArray<number>, dividerIndex: number, nextRatio: number) => {
      applyMutation((current) => {
        if (current.arrangement === null) return current;
        const nextArrangement = resizeSplit(current.arrangement, splitPath, dividerIndex, nextRatio);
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
