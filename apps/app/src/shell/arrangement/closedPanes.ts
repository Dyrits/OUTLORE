/** The key a quest's closed panes are remembered under on one host. */
export const closedPaneScopeOf = (hostKey: string, questId: string): string => `${hostKey}\u0000${questId}`;

/** The most closed panes remembered for one quest. */
const rememberedPanes = 10;

/** The panes each quest closed since the app started, which Reopen last closed pane brings back, the newest first. */
export type ClosedPanes = {
  /** Whether a remembered pane of the quest can be reopened now. */
  readonly has: (scope: string, isReopenable: (paneId: string) => boolean) => boolean;
  readonly push: (scope: string, paneId: string) => void;
  /** Removes and returns the newest pane of the quest that can be reopened now, or null where there is none. */
  readonly take: (scope: string, isReopenable: (paneId: string) => boolean) => string | null;
};

/** Creates an empty memory of closed panes, kept for as long as the app runs and never written to the device. */
export const createClosedPanes = (): ClosedPanes => {
  const stacks = new Map<string, ReadonlyArray<string>>();
  const stackOf = (scope: string) => stacks.get(scope) ?? [];
  return {
    has: (scope, isReopenable) => stackOf(scope).some(isReopenable),
    push: (scope, paneId) => {
      stacks.set(scope, [...stackOf(scope).filter((entry) => entry !== paneId), paneId].slice(-rememberedPanes));
    },
    take: (scope, isReopenable) => {
      const paneId = stackOf(scope).findLast(isReopenable) ?? null;
      if (paneId !== null)
        stacks.set(
          scope,
          stackOf(scope).filter((entry) => entry !== paneId),
        );
      return paneId;
    },
  };
};

/** The closed panes of this run of the app, which outlive the pane host. */
export const closedPanes = createClosedPanes();
