import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { ChronicleTargetContext } from "../conversation/chronicleTarget";
import { type PaneRequest, type PaneWatch, paneRequestAfter } from "./paneRequests";

type Pending = { readonly missionId: string; readonly request: PaneRequest };

/**
 * Turns what the window's location and the Chronicle ask into pane openings, each held until the quest's thread list
 * names the thread, so a pane is never opened for a thread that has not arrived or is gone.
 */
export function usePaneRequests({
  allowedPaneIds,
  onSplitHandled,
  perform,
  topThreadId,
  watch,
}: {
  /** The panes the loaded quest allows, or null until its thread list has arrived. */
  allowedPaneIds: ReadonlyArray<string> | null;
  onSplitHandled: () => void;
  perform: (request: PaneRequest) => void;
  topThreadId: string | null;
  watch: PaneWatch;
}): (request: PaneRequest) => void {
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  const watchRef = useRef(watch);
  watchRef.current = watch;
  const performRef = useRef(perform);
  performRef.current = perform;
  const splitHandledRef = useRef(onSplitHandled);
  splitHandledRef.current = onSplitHandled;
  const previousRef = useRef<PaneWatch | null>(null);

  const ask = useCallback((request: PaneRequest) => {
    const { missionId } = watchRef.current;
    if (missionId === null) return;
    const next = { missionId, request };
    pendingRef.current = next;
    setPending(next);
  }, []);

  const { missionId, openCount, openThread, splitThread } = watch;
  useEffect(() => {
    const next = { missionId, openCount, openThread, splitThread };
    const request = paneRequestAfter(previousRef.current, next);
    previousRef.current = next;
    // An opening still waiting for another quest's thread is dropped, so that quest comes back as it was left.
    if (pendingRef.current !== null && pendingRef.current.missionId !== missionId) {
      pendingRef.current = null;
      setPending(null);
    }
    if (splitThread !== null) splitHandledRef.current();
    if (request === null) return;
    const held = pendingRef.current;
    // A pane that opened a thread has already asked, from its own place; the location only repeats it.
    const isRepeated =
      held !== null &&
      held.missionId === missionId &&
      held.request.kind === "thread" &&
      request.kind === "thread" &&
      !request.isSplit &&
      held.request.threadId === request.threadId;
    if (!isRepeated) ask(request);
  }, [ask, missionId, openCount, openThread, splitThread]);

  const target = useContext(ChronicleTargetContext);
  const targetThread = target === null ? null : (target.threadId ?? topThreadId);
  useEffect(() => {
    if (target === null || targetThread === null) return;
    ask({ isSplit: false, kind: "thread", replacedPaneId: null, sourcePaneId: null, threadId: targetThread });
  }, [ask, target, targetThread]);

  useEffect(() => {
    if (pending === null || pending.missionId !== missionId || allowedPaneIds === null) return;
    if (pending.request.kind === "thread" && !allowedPaneIds.includes(pending.request.threadId)) return;
    if (pendingRef.current !== pending) return;
    pendingRef.current = null;
    setPending(null);
    performRef.current(pending.request);
  }, [allowedPaneIds, missionId, pending]);

  return ask;
}
