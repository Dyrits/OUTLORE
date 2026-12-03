import { useEffect, useRef } from "react";
import { channelId } from "./arrangement/paneIds";
import type { PaneActions } from "./paneActions";

/** Runs `answer` once for each new ask that is not null, which waits while `isReady` is false. */
const useEachAsk = (ask: object | null, isReady: boolean, answer: () => void) => {
  const answered = useRef<object | null>(null);
  const latest = useRef(answer);
  latest.current = answer;
  useEffect(() => {
    if (!isReady || ask === null || answered.current === ask) return;
    answered.current = ask;
    latest.current();
  }, [ask, isReady]);
};

/** Runs `answer` each time the count rises while `isReady`; a rise met while it is not is dropped, never kept for later. */
const useEachRise = (count: number, isReady: boolean, answer: () => void) => {
  // The count the host mounts with was asked of the panes before these ones.
  const seen = useRef(count);
  const latest = useRef({ answer, isReady });
  latest.current = { answer, isReady };
  useEffect(() => {
    if (seen.current === count) return;
    seen.current = count;
    if (latest.current.isReady) latest.current.answer();
  }, [count]);
};

/**
 * Answers what the rest of the window asks of the panes: the channel's list of quests, a quest's list of errands, and
 * Reopen the last closed pane.
 */
export function usePaneAsks({
  actions,
  errandsRequest,
  questPaneId,
  questsRequest,
  reopenPaneCount,
}: {
  actions: PaneActions;
  errandsRequest: object | null;
  /** The loaded quest's own pane, or null while none is loaded. */
  questPaneId: string | null;
  questsRequest: object | null;
  reopenPaneCount: number;
}): void {
  useEachAsk(questsRequest, true, () => actions.openList(channelId));
  useEachAsk(errandsRequest, questPaneId !== null, () => actions.openList(questPaneId ?? channelId));
  useEachRise(reopenPaneCount, questPaneId !== null, actions.reopenClosed);
}
