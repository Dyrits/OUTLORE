import { MissionId, type MissionSummary, ThreadId } from "@outlore/contracts";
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

/**
 * The quest a press reopens: the one the place saved, dropped when the device no longer lists it or when it now belongs
 * to another Outpost (null for the Borderlands), since the channel follows the open quest and the press would then
 * leave the Outpost it was made on. The caller says which quests exist and where the place stands.
 */
export function restoredQuestOf(
  view: OutpostView,
  quests: ReadonlyArray<Pick<MissionSummary, "id" | "workspaceId">>,
  outpostId: string | null,
): MissionId | null {
  if (view.questId === null) return null;
  const saved = quests.find((quest) => `${quest.id}` === view.questId);
  return saved !== undefined && saved.workspaceId === outpostId ? MissionId.make(view.questId) : null;
}

/**
 * Whether a press on an Outpost still waits for the quest listing: its saved quest can only be told from a vanished one
 * once the listing has loaded, so the press is not taken, and nothing of the place is dropped, before then. A pointer at
 * the channel reopens no quest and never waits.
 */
export function isPressWaitingOf(
  request: { readonly isPointingAtChannel: boolean },
  areQuestsListed: boolean,
): boolean {
  return !request.isPointingAtChannel && !areQuestsListed;
}

/** What the window has open, and the counts of its openings: how the memory tells the owner's gestures from a restart. */
export type WindowOpening = {
  readonly errandOpenCount: number;
  readonly missionId: string | null;
  readonly openCount: number;
  readonly openThread: string | null;
};

/**
 * Whether what the window has open is the place's truth to save: a quest or errand was open when the place was loaded
 * (the window arrived by opening it), or the owner has opened or closed one since. A place loaded with nothing open,
 * as the window's Home is after a restart, is not: its saved quest waits for the press that reopens it.
 */
export function isOpeningOwnedOf(atLoad: WindowOpening, now: WindowOpening): boolean {
  return (
    atLoad.missionId !== null ||
    atLoad.openThread !== null ||
    atLoad.missionId !== now.missionId ||
    atLoad.openThread !== now.openThread ||
    atLoad.openCount !== now.openCount ||
    atLoad.errandOpenCount !== now.errandOpenCount
  );
}

/** What to save of a place's quest and errand: what the window shows when that is the place's truth, else what it kept. */
function openedToSaveOf(earlier: OutpostView, open: OpenedOfPlace, isOwned: boolean): OpenedOfPlace {
  return isOwned ? open : { ...open, errandThreadId: null, questId: earlier.questId };
}

/**
 * The errand a quest opens on: the last one its owner opened on this device, dropped when it is no longer one of the
 * quest's threads or was archived, so a vanished or put-away errand leaves the list to show.
 */
export function restoredErrandOf(
  view: OutpostView,
  questId: MissionId,
  threads: ReadonlyArray<{ readonly id: string; readonly isArchived?: boolean | undefined }>,
): ThreadId | null {
  const errand = view.errandByQuest[`${questId}`];
  const isListed = threads.some((thread) => thread.id === errand && thread.isArchived !== true);
  return errand !== undefined && isListed ? ThreadId.make(errand) : null;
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

/**
 * The view to save of a place as the window shows it: savedViewOf, except that a window which has not yet opened or
 * closed a quest or errand in the place (isOpeningOwnedOf) leaves its saved quest and errand as they were.
 */
export function viewToSaveOf(
  earlier: OutpostView,
  columns: ColumnState,
  open: OpenedOfPlace,
  isOpeningOwned: boolean,
): OutpostView {
  return savedViewOf(earlier, columns, openedToSaveOf(earlier, open, isOpeningOwned));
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
