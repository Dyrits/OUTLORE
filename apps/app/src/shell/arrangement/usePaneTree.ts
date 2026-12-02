import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Arrangement, type DropEdge, minPaneWidth } from "./arrangement";
import type { LayoutBounds, PaneSlot, SplitDivider } from "./arrangementLayout";
import { type FoldedNotches, foldedNotchesOf } from "./arrangementNotches";
import type { OpenResult } from "./arrangementOpening";
import {
  type ArrangementStorage,
  loadArrangement,
  markArrangementOpened,
  removeArrangement,
  saveArrangement,
} from "./arrangementStore";
import {
  closedStateOf,
  droppedStateOf,
  focusedStateOf,
  foldedStateOf,
  initialPaneTreeStateOf,
  openedStateOf,
  type PaneTreeState,
  type PersistMode,
  paneLayoutOf,
  prunedStateOf,
  resizedStateOf,
  type ScopedPaneTreeState,
  splitStateOf,
  stateForScope,
} from "./paneTreeState";

const resizePersistDelayMs = 150;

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
  /** Flushes any debounced resize persistence immediately, such as on divider drag release. */
  readonly commitResize: () => void;
  readonly dividers: ReadonlyArray<SplitDivider>;
  readonly dropOnEdge: (draggedPaneId: string, targetPaneId: string, edge: DropEdge) => void;
  readonly focus: (paneId: string) => void;
  readonly fold: (paneId: string) => void;
  readonly folded: ReadonlyArray<string>;
  readonly notches: ReadonlyArray<FoldedNotches>;
  /** Opens a pane from a source and reports where it was placed or which pane it replaced. */
  readonly open: (sourcePaneId: string, newPaneId: string) => OpenResult;
  readonly recency: ReadonlyArray<string>;
  /** Moves a divider's boundary to `firstFraction` of its split as shown. */
  readonly resize: (divider: SplitDivider, firstFraction: number) => void;
  readonly reveal: (paneId: string) => void;
  readonly slots: ReadonlyArray<PaneSlot>;
  readonly splitDown: (sourcePaneId: string, newPaneId: string) => void;
};

const loadScopeState = (
  hostKey: string,
  questId: string,
  initialPaneId: string | null,
  validPaneIds: ReadonlySet<string> | ReadonlyArray<string> | null,
  storage: ArrangementStorage | undefined,
): PaneTreeState => initialPaneTreeStateOf(loadArrangement(hostKey, questId, validPaneIds, storage), initialPaneId);

/** Manages one quest's split tree, LRU recency, folding, edge notches, and versioned arrangement persistence. */
export function usePaneTree({
  bounds,
  hostKey,
  initialPaneId,
  minimumWidth = minPaneWidth,
  questId,
  storage,
  validPaneIds = null,
}: UsePaneTreeOptions): PaneTreeHandle {
  const scopeKey = `${hostKey}\u0000${questId}`;
  const [storedState, setState] = useState<ScopedPaneTreeState>(() => ({
    ...loadScopeState(hostKey, questId, initialPaneId, validPaneIds, storage),
    persistMode: "none",
    revision: 0,
    scopeKey,
  }));

  // Scope changes and known-list pruning take effect in the same render without bumping revision, so unknown or
  // still-loading pane lists can never overwrite a saved Arrangement on their own.
  const scopedState = stateForScope(storedState, scopeKey, () =>
    loadScopeState(hostKey, questId, initialPaneId, validPaneIds, storage),
  );
  const pruned = prunedStateOf(scopedState, validPaneIds);
  const state: ScopedPaneTreeState =
    pruned === scopedState
      ? scopedState
      : { ...pruned, persistMode: scopedState.persistMode, revision: scopedState.revision, scopeKey };
  if (state !== storedState) setState(state);

  const stateRef = useRef(state);
  stateRef.current = state;

  const lastPersistedRef = useRef({ revision: 0, scopeKey });
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFlushRef = useRef<(() => void) | null>(null);

  const commitResize = useCallback(() => {
    pendingFlushRef.current?.();
  }, []);

  // Record when the quest was opened separately from layout edits so Quick open orders by recent opens.
  useEffect(() => {
    const current = stateRef.current;
    const fallback =
      current.arrangement === null
        ? null
        : { arrangement: current.arrangement, folded: current.explicitlyFolded, recency: current.recency };
    markArrangementOpened(hostKey, questId, fallback, storage);
    return () => {
      pendingFlushRef.current?.();
    };
  }, [hostKey, questId, storage]);

  // Persist only owner changes, after commit, debouncing continuous divider drags until pause or release.
  useEffect(() => {
    if (state.revision === 0 || state.persistMode === "none") return;
    if (lastPersistedRef.current.scopeKey === state.scopeKey && lastPersistedRef.current.revision === state.revision) {
      return;
    }
    const flush = () => {
      if (pendingTimerRef.current !== null) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingFlushRef.current = null;
      if (state.arrangement === null) {
        removeArrangement(hostKey, questId, storage);
      } else {
        saveArrangement(
          hostKey,
          questId,
          { arrangement: state.arrangement, folded: state.explicitlyFolded, recency: state.recency },
          storage,
        );
      }
      lastPersistedRef.current = { revision: state.revision, scopeKey: state.scopeKey };
    };
    if (state.persistMode === "immediate") {
      flush();
      return;
    }
    if (pendingTimerRef.current !== null) clearTimeout(pendingTimerRef.current);
    pendingFlushRef.current = flush;
    pendingTimerRef.current = setTimeout(flush, resizePersistDelayMs);
    return () => {
      if (pendingTimerRef.current !== null) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
    };
  }, [hostKey, questId, state, storage]);

  const commitTransition = useCallback(
    (updater: (current: PaneTreeState) => PaneTreeState, persistMode: PersistMode = "immediate") => {
      const current = stateRef.current;
      if (current.scopeKey !== scopeKey) return;
      const changed = updater(current);
      if (changed === current) return;
      const next: ScopedPaneTreeState = { ...changed, persistMode, revision: current.revision + 1, scopeKey };
      stateRef.current = next;
      setState(next);
    },
    [scopeKey],
  );

  const open = useCallback(
    (sourcePaneId: string, newPaneId: string): OpenResult => {
      const current = stateRef.current;
      const outcome = openedStateOf(current, sourcePaneId, newPaneId);
      if (outcome.state !== current && current.scopeKey === scopeKey) {
        const next: ScopedPaneTreeState = {
          ...outcome.state,
          persistMode: "immediate",
          revision: current.revision + 1,
          scopeKey,
        };
        stateRef.current = next;
        setState(next);
      }
      return outcome.result;
    },
    [scopeKey],
  );

  const splitDown = useCallback(
    (sourcePaneId: string, newPaneId: string) =>
      commitTransition((current) => splitStateOf(current, sourcePaneId, newPaneId)),
    [commitTransition],
  );

  const dropOnEdge = useCallback(
    (draggedPaneId: string, targetPaneId: string, edge: DropEdge) =>
      commitTransition((current) => droppedStateOf(current, draggedPaneId, targetPaneId, edge)),
    [commitTransition],
  );

  const close = useCallback(
    (paneId: string) => commitTransition((current) => closedStateOf(current, paneId)),
    [commitTransition],
  );

  const fold = useCallback(
    (paneId: string) => commitTransition((current) => foldedStateOf(current, paneId)),
    [commitTransition],
  );

  const activatePane = useCallback(
    (paneId: string) => commitTransition((current) => focusedStateOf(current, paneId)),
    [commitTransition],
  );

  const resize = useCallback(
    (divider: SplitDivider, firstFraction: number) =>
      commitTransition((current) => resizedStateOf(current, divider, firstFraction), "debounced"),
    [commitTransition],
  );

  const computed = useMemo(() => paneLayoutOf(state, bounds, minimumWidth), [bounds, minimumWidth, state]);
  const notches = useMemo(
    () =>
      state.arrangement === null ? [] : foldedNotchesOf(state.arrangement, computed.slots, computed.folded, bounds),
    [bounds, computed.folded, computed.slots, state.arrangement],
  );

  return {
    arrangement: state.arrangement,
    close,
    commitResize,
    dividers: computed.dividers,
    dropOnEdge,
    focus: activatePane,
    fold,
    folded: computed.folded,
    notches,
    open,
    recency: state.recency,
    resize,
    reveal: activatePane,
    slots: computed.slots,
    splitDown,
  };
}
