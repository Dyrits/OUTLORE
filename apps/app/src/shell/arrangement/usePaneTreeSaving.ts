import { type RefObject, useCallback, useEffect, useRef } from "react";
import { paneIdsOf, pruneArrangement } from "./arrangement";
import {
  type ArrangedPanes,
  type ArrangementStorage,
  markArrangementOpened,
  removeArrangement,
  saveArrangement,
} from "./arrangementStore";
import type { ScopedPaneTreeState } from "./paneTreeState";

const resizePersistDelayMs = 150;

type PaneTreeSaving = {
  readonly auxiliaryPaneIds: ReadonlyArray<string> | undefined;
  readonly hostKey: string;
  /** The state as the owner last left it, which is what is saved. */
  readonly ownerState: ScopedPaneTreeState;
  /** The quest saved, or null when the panes belong to no quest and nothing is recorded. */
  readonly questId: string | null;
  /** The committed state transitions build from, saved for a quest opened for the first time. */
  readonly stateRef: RefObject<ScopedPaneTreeState>;
  readonly storage: ArrangementStorage | undefined;
  /** Panes that never persist, such as the shell's errand starter: the save drops them. */
  readonly transientPaneIds: ReadonlyArray<string> | undefined;
};

/** The panes a save keeps of a state: the tree without its transient panes, or none when only auxiliary ones remain. */
const savedPanesOf = (
  state: ScopedPaneTreeState,
  transientPaneIds: ReadonlyArray<string> | undefined,
  auxiliaryPaneIds: ReadonlyArray<string> | undefined,
): ArrangedPanes | null => {
  if (state.arrangement === null) return null;
  const kept = paneIdsOf(state.arrangement).filter((paneId) => !transientPaneIds?.includes(paneId));
  if (kept.every((paneId) => auxiliaryPaneIds?.includes(paneId))) return null;
  const arrangement = pruneArrangement(state.arrangement, kept);
  return arrangement === null ? null : { arrangement, folded: state.explicitlyFolded, recency: state.recency };
};

/**
 * Records that a quest was opened and saves the owner's changes to its panes, returning the flush of a debounced resize.
 */
export function usePaneTreeSaving({
  auxiliaryPaneIds,
  hostKey,
  ownerState,
  questId,
  stateRef,
  storage,
  transientPaneIds,
}: PaneTreeSaving): () => void {
  // The state object itself marks what was written: revisions restart each time a quest is loaded.
  const savedStateRef = useRef<ScopedPaneTreeState | null>(null);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFlushRef = useRef<(() => void) | null>(null);

  const commitResize = useCallback(() => {
    pendingFlushRef.current?.();
  }, []);

  // Record when the quest was opened separately from layout edits so Quick open orders by recent opens.
  useEffect(() => {
    if (questId === null) return;
    const fallback = savedPanesOf(stateRef.current, transientPaneIds, auxiliaryPaneIds);
    markArrangementOpened(hostKey, questId, fallback, storage);
    return () => {
      pendingFlushRef.current?.();
    };
  }, [auxiliaryPaneIds, hostKey, questId, stateRef, storage, transientPaneIds]);

  // Persist only owner changes, after commit, debouncing continuous divider drags until pause or release.
  useEffect(() => {
    if (questId === null || ownerState.revision === 0 || ownerState.persistMode === "none") return;
    if (savedStateRef.current === ownerState) return;
    const flush = () => {
      if (pendingTimerRef.current !== null) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingFlushRef.current = null;
      const panes = savedPanesOf(ownerState, transientPaneIds, auxiliaryPaneIds);
      // Closing the last pane forgets the Arrangement, so the quest never reopens with nothing on screen.
      if (panes === null) {
        removeArrangement(hostKey, questId, storage);
      } else {
        saveArrangement(hostKey, questId, panes, storage);
      }
      savedStateRef.current = ownerState;
    };
    if (ownerState.persistMode === "immediate") {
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
  }, [auxiliaryPaneIds, hostKey, ownerState, questId, storage, transientPaneIds]);

  return commitResize;
}
