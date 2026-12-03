import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { type Arrangement, type DropEdge, minPaneWidth } from "./arrangement";
import type { LayoutBounds, PaneSlot, SplitDivider } from "./arrangementLayout";
import { type FoldedNotches, foldedNotchesOf } from "./arrangementNotches";
import type { OpenResult } from "./arrangementOpening";
import { type ArrangementStorage, loadArrangement } from "./arrangementStore";
import { firstOpenedStateOf } from "./paneTreeEdits";
import {
  type PaneTreeState,
  paneLayoutOf,
  type ScopedPaneTreeState,
  shownStateOf,
  stateForScope,
} from "./paneTreeState";
import { usePaneTreeActions } from "./usePaneTreeActions";
import { usePaneTreeSaving } from "./usePaneTreeSaving";

/** Options configuring the quest pane tree hook and its backing persistence. */
export type UsePaneTreeOptions = {
  /** Panes that make no Arrangement on their own, such as the Outpost's channel: a tree of only these keeps no record. */
  readonly auxiliaryPaneIds?: ReadonlyArray<string>;
  readonly bounds: LayoutBounds;
  readonly hostKey: string;
  readonly initialPaneId: string | null;
  /** Whether `validPaneIds` names every pane the quest has; until it does, no pane is dropped. */
  readonly isPaneListComplete?: boolean;
  /** A pane the owner has open, which stays left of the quest's panes as the quest opens. */
  readonly keptPaneId?: string | null;
  readonly minimumWidth?: number;
  /** The quest whose Arrangement is loaded and saved, or null for panes that belong to no quest and are never saved. */
  readonly questId: string | null;
  readonly storage?: ArrangementStorage;
  /** Panes that never persist, such as the shell's errand starter: a save drops them. */
  readonly transientPaneIds?: ReadonlyArray<string>;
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
  readonly equalize: () => void;
  readonly expand: (paneId: string) => void;
  readonly focus: (paneId: string) => void;
  readonly fold: (paneId: string) => void;
  readonly folded: ReadonlyArray<string>;
  readonly notches: ReadonlyArray<FoldedNotches>;
  /** Opens a pane from a source and reports where it was placed or which pane it replaced. */
  readonly open: (sourcePaneId: string, newPaneId: string) => OpenResult;
  /** Opens a pane left of every row, when a column is free for it. */
  readonly openBeside: (paneId: string) => void;
  readonly recency: ReadonlyArray<string>;
  /** Moves a divider's boundary to `firstFraction` of its split as shown. */
  readonly resize: (divider: SplitDivider, firstFraction: number) => void;
  /** Puts one pane in the place of another, as a new errand takes the place of its starter. */
  readonly replace: (targetPaneId: string, newPaneId: string) => void;
  readonly reveal: (paneId: string) => void;
  readonly slots: ReadonlyArray<PaneSlot>;
  readonly splitDown: (sourcePaneId: string, newPaneId: string) => void;
};

const loadScopeState = (
  hostKey: string,
  questId: string | null,
  initialPaneId: string | null,
  keptPaneId: string | null,
  storage: ArrangementStorage | undefined,
): PaneTreeState =>
  firstOpenedStateOf(
    questId === null ? null : loadArrangement(hostKey, questId, null, storage),
    initialPaneId,
    keptPaneId,
  );

/** Manages one quest's split tree, LRU recency, folding, edge notches, and versioned arrangement persistence. */
export function usePaneTree({
  auxiliaryPaneIds,
  bounds,
  hostKey,
  initialPaneId,
  isPaneListComplete = false,
  keptPaneId = null,
  minimumWidth = minPaneWidth,
  questId,
  storage,
  transientPaneIds,
  validPaneIds = null,
}: UsePaneTreeOptions): PaneTreeHandle {
  // Panes of no quest are told apart by their first pane, since no quest names them.
  const scopeKey = `${hostKey}\u0000${questId ?? `\u0000${initialPaneId ?? ""}`}`;
  const [storedState, setState] = useState<ScopedPaneTreeState>(() => ({
    ...loadScopeState(hostKey, questId, initialPaneId, keptPaneId, storage),
    persistMode: "none",
    revision: 0,
    scopeKey,
  }));

  // A scope change takes effect in the same render, so no frame shows another quest's panes.
  const ownerState = stateForScope(storedState, scopeKey, () =>
    loadScopeState(hostKey, questId, initialPaneId, keptPaneId, storage),
  );
  if (ownerState !== storedState) setState(ownerState);

  const completePaneIds = isPaneListComplete ? validPaneIds : null;
  const state = useMemo(
    () => shownStateOf(ownerState, completePaneIds, initialPaneId),
    [completePaneIds, initialPaneId, ownerState],
  );

  // Panes the owner opened while the complete list still lacked them stay in the state transitions build from until the list includes them.
  const openedPaneIdsRef = useRef<Set<string>>(new Set());

  // Written after commit, so a render React discards never changes what the callbacks on screen act on.
  const stateRef = useRef<ScopedPaneTreeState>(ownerState);
  useLayoutEffect(() => {
    if (completePaneIds !== null) {
      for (const paneId of completePaneIds) {
        openedPaneIdsRef.current.delete(paneId);
      }
    }
    const keptPaneIds = completePaneIds === null ? null : new Set([...completePaneIds, ...openedPaneIdsRef.current]);
    stateRef.current = shownStateOf(ownerState, keptPaneIds, initialPaneId);
  }, [completePaneIds, initialPaneId, ownerState]);

  const commitResize = usePaneTreeSaving({
    auxiliaryPaneIds,
    hostKey,
    ownerState,
    questId,
    stateRef,
    storage,
    transientPaneIds,
  });

  const { close, dropOnEdge, equalize, expand, focus, fold, open, openBeside, replace, resize, reveal, splitDown } =
    usePaneTreeActions({ openedPaneIdsRef, scopeKey, setState, stateRef });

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
    equalize,
    expand,
    focus,
    fold,
    folded: computed.folded,
    notches,
    open,
    openBeside,
    recency: state.recency,
    replace,
    resize,
    reveal,
    slots: computed.slots,
    splitDown,
  };
}
