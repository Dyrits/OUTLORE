import { type RefObject, useCallback, useEffect, useRef } from "react";
import { type ArrangementStorage, markArrangementOpened, removeArrangement, saveArrangement } from "./arrangementStore";
import type { ScopedPaneTreeState } from "./paneTreeState";

const resizePersistDelayMs = 150;

type PaneTreeSaving = {
  readonly hostKey: string;
  /** The state as the owner last left it, which is what is saved. */
  readonly ownerState: ScopedPaneTreeState;
  readonly questId: string;
  /** The committed state transitions build from, saved for a quest opened for the first time. */
  readonly stateRef: RefObject<ScopedPaneTreeState>;
  readonly storage: ArrangementStorage | undefined;
};

/**
 * Records that a quest was opened and saves the owner's changes to its panes, returning the flush of a debounced resize.
 */
export function usePaneTreeSaving({ hostKey, ownerState, questId, stateRef, storage }: PaneTreeSaving): () => void {
  // The state object itself marks what was written: revisions restart each time a quest is loaded.
  const savedStateRef = useRef<ScopedPaneTreeState | null>(null);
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
  }, [hostKey, questId, stateRef, storage]);

  // Persist only owner changes, after commit, debouncing continuous divider drags until pause or release.
  useEffect(() => {
    if (ownerState.revision === 0 || ownerState.persistMode === "none") return;
    if (savedStateRef.current === ownerState) return;
    const flush = () => {
      if (pendingTimerRef.current !== null) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingFlushRef.current = null;
      // Closing the last pane forgets the Arrangement, so the quest never reopens with nothing on screen.
      if (ownerState.arrangement === null) {
        removeArrangement(hostKey, questId, storage);
      } else {
        saveArrangement(
          hostKey,
          questId,
          { arrangement: ownerState.arrangement, folded: ownerState.explicitlyFolded, recency: ownerState.recency },
          storage,
        );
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
  }, [hostKey, ownerState, questId, storage]);

  return commitResize;
}
