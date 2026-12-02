// What the window asks of a quest's panes (realm-workspaces): the owner's navigation names a quest and at most one
// thread, and the panes decide from how that changed what to open, so a quest otherwise opens as it was left.

/** What the window's location says about the open quest's panes. */
export type PaneWatch = {
  readonly missionId: string | null;
  /** Raised each time the owner selects the quest. */
  readonly openCount: number;
  readonly openThread: string | null;
  /** The thread asked into a new split, until the panes have taken the request. */
  readonly splitThread: string | null;
};

/** A thread the panes are asked to show, or the quest's own pane asked back. */
export type PaneRequest =
  | {
      readonly kind: "thread";
      readonly isSplit: boolean;
      /** The pane the new one takes the place of, as a new errand takes its starter's. */
      readonly replacedPaneId: string | null;
      readonly sourcePaneId: string | null;
      readonly threadId: string;
    }
  | { readonly kind: "quest" };

const threadRequestOf = (threadId: string, isSplit: boolean): PaneRequest => ({
  isSplit,
  kind: "thread",
  replacedPaneId: null,
  sourcePaneId: null,
  threadId,
});

/** What a change of the location asks of the panes, or null when the quest's panes stay as they are. */
export const paneRequestAfter = (previous: PaneWatch | null, next: PaneWatch): PaneRequest | null => {
  if (next.missionId === null) return null;
  if (next.splitThread !== null && next.splitThread !== previous?.splitThread)
    return threadRequestOf(next.splitThread, true);
  const asked = next.openThread === null ? null : threadRequestOf(next.openThread, false);
  if (previous === null || previous.missionId !== next.missionId) return asked;
  if (previous.openThread !== next.openThread && asked !== null) return asked;
  return previous.openCount === next.openCount ? null : { kind: "quest" };
};

/** The pane a new one opens from: the quest's, so errands line up beside it, or the one in use for a new split. */
export const sourcePaneOf = ({
  focused,
  isSplit,
  paneIds,
  questPaneId,
}: {
  focused: string | null;
  isSplit: boolean;
  paneIds: ReadonlyArray<string>;
  questPaneId: string;
}): string => {
  const preferred = isSplit ? [focused, questPaneId] : [questPaneId, focused];
  return preferred.find((paneId) => paneId !== null && paneIds.includes(paneId)) ?? paneIds.at(-1) ?? questPaneId;
};
