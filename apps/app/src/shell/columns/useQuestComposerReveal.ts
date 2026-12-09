import type { ThreadId } from "@outlore/contracts";
import { type Dispatch, type SetStateAction, useCallback, useEffect, useRef } from "react";
import { focusThreadComposer, focusThreadComposerOnceDrawn } from "../../conversation/useComments";
import { type ColumnState, revealedColumn } from "./columnState";

/** What the reveal is given of the quest column. */
export type QuestComposerRevealInput = {
  /** Whether the quest column shows. */
  readonly isQuestShown: boolean;
  /** The thread of the quest open in the column, or null while it holds none. */
  readonly questThreadId: ThreadId | null;
  /** Moves the columns' state, which brings the quest column back into sight. */
  readonly setColumns: Dispatch<SetStateAction<ColumnState>>;
};

/**
 * Focuses a thread's message box from inside the columns (realm-workspaces, task 38). The quest's box is brought into
 * sight first when its column is folded, has given way or is hidden by an expanded errand: a hidden box takes no focus.
 */
export function useQuestComposerReveal(input: QuestComposerRevealInput): (threadId: string) => void {
  const latest = useRef(input);
  latest.current = input;
  const awaited = useRef<string | null>(null);
  // Runs after the commit that shows the column, where the box can take the focus.
  useEffect(() => {
    const threadId = awaited.current;
    if (threadId === null || !latest.current.isQuestShown) return;
    awaited.current = null;
    focusThreadComposerOnceDrawn(threadId);
  });
  return useCallback((threadId: string) => {
    const { isQuestShown, questThreadId, setColumns } = latest.current;
    if (threadId !== questThreadId) {
      focusThreadComposer(threadId);
      return;
    }
    // A column shown a moment ago may still be reading its conversation, with no box to focus yet.
    if (isQuestShown) {
      focusThreadComposerOnceDrawn(threadId);
      return;
    }
    awaited.current = threadId;
    setColumns((state) => revealedColumn(state, "quest"));
  }, []);
}
