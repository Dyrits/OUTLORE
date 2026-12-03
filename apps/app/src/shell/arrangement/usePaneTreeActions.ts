import type { Dispatch, MutableRefObject, RefObject, SetStateAction } from "react";
import { useCallback } from "react";
import type { DropEdge } from "./arrangement";
import type { SplitDivider } from "./arrangementLayout";
import type { OpenResult } from "./arrangementOpening";
import { equalizedStateOf, expandedStateOf, openedBesideStateOf, replacedStateOf } from "./paneTreeEdits";
import {
  closedStateOf,
  droppedStateOf,
  focusedStateOf,
  foldedStateOf,
  openedStateOf,
  type PaneTreeState,
  type PersistMode,
  resizedStateOf,
  type ScopedPaneTreeState,
  splitStateOf,
} from "./paneTreeState";

/** What the pane tree's actions read and write. */
export type PaneTreeActionsInput = {
  /** Panes opened while the complete list still lacked them, so no transition drops them. */
  readonly openedPaneIdsRef: MutableRefObject<Set<string>>;
  /** The scope the actions act on, so a pane of another quest is never moved. */
  readonly scopeKey: string;
  readonly setState: Dispatch<SetStateAction<ScopedPaneTreeState>>;
  /** The state after commit, which the actions read so a render React discards never changes what they act on. */
  readonly stateRef: RefObject<ScopedPaneTreeState>;
};

/** The pane tree's actions: opening, splitting, dragging to an edge, closing, folding, focusing, resizing, and replacing panes. */
export function usePaneTreeActions({ openedPaneIdsRef, scopeKey, setState, stateRef }: PaneTreeActionsInput) {
  const commitTransition = useCallback(
    (
      updater: (current: PaneTreeState) => PaneTreeState,
      persistMode: PersistMode = "immediate",
    ): ScopedPaneTreeState | null => {
      const current = stateRef.current;
      if (current.scopeKey !== scopeKey) return null;
      const changed = updater(current);
      if (changed === current) return null;
      const next: ScopedPaneTreeState = { ...changed, persistMode, revision: current.revision + 1, scopeKey };
      stateRef.current = next;
      setState(next);
      return next;
    },
    [scopeKey, setState, stateRef],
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
        openedPaneIdsRef.current.add(newPaneId);
      }
      return outcome.result;
    },
    [openedPaneIdsRef, scopeKey, setState, stateRef],
  );

  const splitDown = useCallback(
    (sourcePaneId: string, newPaneId: string) => {
      const next = commitTransition((current) => splitStateOf(current, sourcePaneId, newPaneId));
      if (next !== null) openedPaneIdsRef.current.add(newPaneId);
    },
    [commitTransition, openedPaneIdsRef],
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

  const equalize = useCallback(() => commitTransition((current) => equalizedStateOf(current)), [commitTransition]);

  const expand = useCallback(
    (paneId: string) => commitTransition((current) => expandedStateOf(current, paneId)),
    [commitTransition],
  );

  const replace = useCallback(
    (targetPaneId: string, newPaneId: string) =>
      commitTransition((current) => replacedStateOf(current, targetPaneId, newPaneId)),
    [commitTransition],
  );

  const openBeside = useCallback(
    (paneId: string) => commitTransition((current) => openedBesideStateOf(current, paneId)),
    [commitTransition],
  );

  const resize = useCallback(
    (divider: SplitDivider, firstFraction: number) =>
      commitTransition((current) => resizedStateOf(current, divider, firstFraction), "debounced"),
    [commitTransition],
  );

  return {
    close,
    dropOnEdge,
    equalize,
    expand,
    focus: activatePane,
    fold,
    open,
    openBeside,
    replace,
    resize,
    reveal: activatePane,
    splitDown,
  };
}
