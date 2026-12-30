// The tabs of the wide window's side panel (realm-workspaces, CHG-1090): Quests, the open quest's Details, then those
// the owner added from the plus. These rules are pure: what can be added, what shows, and what is chosen after a close.

/** What the plus offers to add as a tab. */
export const addableTabs = ["Rituals", "History", "Outpost", "Journal", "Lore"] as const;
export type AddableTab = (typeof addableTabs)[number];

/** A tab of the panel. */
export type PanelTab = "Details" | "Quests" | AddableTab;

/** What the panel stands beside, which decides the tabs that have something to show. */
export type PanelSubject = {
  /** False for the Borderlands, which have nothing about themselves. */
  readonly isOutpost: boolean;
  readonly isQuestOpen: boolean;
};

/** Whether a tab has something to show: the Journal and the Lore are a quest's, and only an Outpost tells of itself. */
const isOffered = (tab: AddableTab, { isOutpost, isQuestOpen }: PanelSubject): boolean => {
  if (tab === "Outpost") return isOutpost;
  if (tab === "Journal" || tab === "Lore") return isQuestOpen;
  return true;
};

/** The tabs the panel shows, in order. An added tab with nothing to show here is kept, out of sight, for when it has. */
export const panelTabsOf = (added: ReadonlyArray<AddableTab>, subject: PanelSubject): ReadonlyArray<PanelTab> => [
  "Quests",
  ...(subject.isQuestOpen ? (["Details"] as const) : []),
  ...added.filter((tab) => isOffered(tab, subject)),
];

/** The tabs the plus can still add here. */
export const tabsToAddOf = (added: ReadonlyArray<AddableTab>, subject: PanelSubject): ReadonlyArray<AddableTab> =>
  addableTabs.filter((tab) => isOffered(tab, subject) && !added.includes(tab));

/** The tab on show: the chosen one, or the quests where the chosen one has nothing to show here. */
export const shownTabOf = (chosen: PanelTab, tabs: ReadonlyArray<PanelTab>): PanelTab =>
  tabs.includes(chosen) ? chosen : "Quests";

/** The tab chosen once the one on show is closed: the one before it. */
export const tabAfterClose = (tabs: ReadonlyArray<PanelTab>, closed: PanelTab): PanelTab =>
  tabs[tabs.indexOf(closed) - 1] ?? "Quests";

/** The added tabs as the device remembers them; a name it no longer knows is dropped. */
export const addedTabsOf = (stored: string | null): ReadonlyArray<AddableTab> => {
  const names = stored?.split(",") ?? [];
  return [...new Set(names)].flatMap((name) => addableTabs.filter((tab) => tab === name));
};
