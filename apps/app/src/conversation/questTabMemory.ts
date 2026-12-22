import { type MutableRefObject, useSyncExternalStore } from "react";

/** The tabs of a thread's pane: the one list, which the type derives from and a saved tab is checked against. */
export const paneTabNames = ["Missives", "Errands", "Quest", "Ritual", "Errand", "Companions"] as const;

/** One tab of a thread's pane. */
export type PaneTabName = (typeof paneTabNames)[number];

/**
 * The tab a quest's pane last showed, kept by the screen: panes remount for each quest, so the quest opened next starts
 * on the tab the owner was on, and errands can be browsed quest after quest without choosing the tab again.
 */
export type QuestTabMemory = MutableRefObject<PaneTabName | null>;

const tabListeners = new Set<() => void>();
let tabRevision = 0;

const subscribeTabs = (listener: () => void) => {
  tabListeners.add(listener);
  return () => {
    tabListeners.delete(listener);
  };
};

/** Notifies column memory that a channel or quest tab changed so the view persists without another navigation change. */
export const notifyTabChanged = (): void => {
  tabRevision += 1;
  for (const listener of tabListeners) listener();
};

/** Monotonic version incremented whenever a channel or quest tab changes. */
export const useTabRevision = (): number =>
  useSyncExternalStore(
    subscribeTabs,
    () => tabRevision,
    () => tabRevision,
  );

/** The tab a quest's pane opens on: Errands when a list was asked for, else the one remembered, else Missives. */
export const initialQuestTabOf = ({
  hasListRequest,
  remembered,
}: {
  hasListRequest: boolean;
  remembered: PaneTabName | null;
}): PaneTabName => (hasListRequest ? "Errands" : (remembered ?? "Missives"));
