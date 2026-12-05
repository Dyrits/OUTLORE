import { MissionId, ThreadId } from "@outlore/contracts";
import type { PaneTabName } from "../../conversation/questTabMemory";
import type { ChannelTab } from "../channelPane";
import type { OutpostView } from "../outpostViews";
import { type ColumnState, revealedColumn, settledColumns } from "./columnState";

// What the columns open for a place, and what they save of it (realm-workspaces, task 07): the per-Outpost memory over
// the Outpost views store. The host reads and writes the store; these rules are pure, so what each place reopens is
// decided in plain Node.

/** What brought the columns to a place: the Outpost pressed, a quest opened, or something pointing at its channel. */
export type ColumnOpening = "channel" | "outpost" | "quest";

/**
 * The columns' state as a place had it: the folds, the quest panel and the panel brought back last from its saved view,
 * the errand panel from the device's own one choice, and nothing expanded, since Expand is never saved.
 */
export function columnStateOfView(view: OutpostView, isErrandPanelOpen: boolean): ColumnState {
  return settledColumns({
    expanded: null,
    foldedColumns: view.foldedColumns,
    isErrandPanelOpen,
    isQuestPanelShown: view.isQuestPanelShown,
    lastPanel: view.lastPanel,
  });
}

/**
 * The columns a place opens with: as it was left when it was pressed, its quest column back unfolded when a quest opens
 * (the channel keeps the fold it was left with), and its channel back unfolded when something points at the channel.
 */
export function openedColumnsOf(view: OutpostView, isErrandPanelOpen: boolean, opening: ColumnOpening): ColumnState {
  const loaded = columnStateOfView(view, isErrandPanelOpen);
  return opening === "outpost" ? loaded : revealedColumn(loaded, opening);
}

/** The quest a press reopens, dropped when the device no longer lists it: the caller says which quests still exist. */
export function restoredQuestOf(view: OutpostView, questIds: ReadonlySet<string>): MissionId | null {
  return view.questId !== null && questIds.has(view.questId) ? MissionId.make(view.questId) : null;
}

/**
 * The errand a quest opens on: the last one its owner opened on this device, dropped when it is no longer one of the
 * quest's threads, so a vanished errand leaves the list to show.
 */
export function restoredErrandOf(
  view: OutpostView,
  questId: MissionId,
  threadIds: ReadonlySet<string>,
): ThreadId | null {
  const errand = view.errandByQuest[`${questId}`];
  return errand !== undefined && threadIds.has(errand) ? ThreadId.make(errand) : null;
}

/** What a place shows of the quest and errand open in it, and of its tabs, when its view is saved. */
export type OpenedOfPlace = {
  /** The channel's tab as its pane last showed it; null while none was kept. */
  readonly channelTab: string | null;
  /** The errand open in the open quest; null while the errand column is on its list. */
  readonly errandThreadId: ThreadId | null;
  /** The quest open in the place; null while none is. */
  readonly questId: string | null;
  /** The quest's tab as its pane last showed it; null while none was kept. */
  readonly questTab: string | null;
};

/**
 * The view to save of what a place shows: the columns' state without the expand, the quest and errand now open, and
 * each tab as its pane left it. A quest with no errand open keeps the last errand its owner opened on this device.
 */
export function savedViewOf(earlier: OutpostView, columns: ColumnState, open: OpenedOfPlace): OutpostView {
  const isErrandOpen = open.questId !== null && open.errandThreadId !== null;
  return {
    channelTab: open.channelTab,
    errandByQuest: isErrandOpen
      ? { ...earlier.errandByQuest, [`${open.questId}`]: `${open.errandThreadId}` }
      : earlier.errandByQuest,
    foldedColumns: [...columns.foldedColumns],
    isQuestPanelShown: columns.isQuestPanelShown,
    lastPanel: columns.lastPanel,
    questId: open.questId,
    questTab: open.questTab,
  };
}

/** The tabs the channel's pane names. */
const channelTabNames = ["Missives", "Quests", "Outpost", "Rituals", "History", "Companions"] as const;

/** The channel tab a place opens on: the one it saved, or null when that is no tab the channel shows. */
export function channelTabOf(view: OutpostView): ChannelTab | null {
  const tab = view.channelTab;
  return tab === null ? null : (channelTabNames.find((name) => name === tab) ?? null);
}

/** The tabs a quest's pane names. */
const questTabNames = ["Missives", "Errands", "Quest", "Ritual", "Errand", "Companions"] as const;

/** The quest tab a place opens on: the one it saved, or null when that is no tab the quest's pane shows. */
export function questTabOf(view: OutpostView): PaneTabName | null {
  const tab = view.questTab;
  return tab === null ? null : (questTabNames.find((name) => name === tab) ?? null);
}
