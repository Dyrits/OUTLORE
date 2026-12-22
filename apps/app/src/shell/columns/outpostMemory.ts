import type { MissionId, MissionSummary, ThreadId } from "@outlore/contracts";
import { errandsKeptOf } from "../errandMemory";
import type { ChannelRequest } from "../location";
import { defaultOutpostView, type OutpostView, type Place } from "../outpostViews";
import { openingChangeOf } from "./columnHostRules";
import {
  type ColumnOpening,
  isErrandLeftOf,
  isOpeningOwnedOf,
  isPressWaitingOf,
  restoredQuestOf,
  viewToSaveOf,
  type WindowOpening,
} from "./columnMemory";
import type { ColumnState } from "./columnState";

// The per-Outpost memory as states and the steps between them (realm-workspaces, task 07): each step takes what the
// columns remember and what the window shows, and answers with what they remember next and what to do about it. The
// hook reads and writes the store and moves the columns; nothing here does, so every step is tested without rendering.

/** What the window has opened, with the last request to bring the errand panel back. */
export type Watched = WindowOpening & {
  readonly errandsRequest: object | null;
  readonly missionId: MissionId | null;
  readonly openThread: ThreadId | null;
};

/** What the columns remember between two looks at the window. */
export type OutpostMemory = {
  /** The place the columns stand on; null before the first one. */
  readonly place: Place | null;
  /** The place's saved view, as last loaded or saved. */
  readonly view: OutpostView;
  /** A quest or errand the memory itself is reopening: its arrival then unfolds nothing. */
  readonly restoringQuest: MissionId | null;
  readonly restoringErrand: ThreadId | null;
  /** What the window had opened when the columns last looked, so that an opening shows its own column. */
  readonly watched: Watched;
  /** What the window had open when the place was loaded, and whether what it shows is the place's truth to save. */
  readonly openedAtLoad: WindowOpening;
  readonly isOpeningOwned: boolean;
  /** The last request of the channel's place that was taken. */
  readonly takenRequest: ChannelRequest | null;
  /** A quest opened before its Outpost is known, which reveals the quest column once its place resolves. */
  readonly pendingQuest: MissionId | null;
  /** What the last save saw, to tell a step back from an errand from a quest opened afresh. */
  readonly saved: WindowOpening;
};

/** The tabs the panes last showed, which each place keeps. */
export type ShownTabs = { readonly channelTab: string | null; readonly questTab: string | null };

/** The memory of columns that have not stood on any place, mounted on what the window shows. */
export const initialOutpostMemory = (watched: Watched): OutpostMemory => ({
  isOpeningOwned: false,
  openedAtLoad: watched,
  pendingQuest: null,
  place: null,
  restoringErrand: null,
  restoringQuest: null,
  saved: watched,
  takenRequest: null,
  view: defaultOutpostView,
  watched,
});

/** Whether two places are the same Outpost of the same Realm on the same host. */
export const isSamePlaceOf = (one: Place | null, other: Place): boolean =>
  one !== null && one.hostKey === other.hostKey && one.realmId === other.realmId && one.outpostId === other.outpostId;

/** Keeps a quest opening pending while its Outpost is not known yet, and drops it once no quest is open. */
export function questAwaited(
  memory: OutpostMemory,
  { missionId, openCount }: Pick<Watched, "missionId" | "openCount">,
  isQuestResolved: boolean,
): OutpostMemory {
  if (missionId === null) return { ...memory, pendingQuest: null };
  const isOpening =
    (memory.place === null && openCount > 0) ||
    missionId !== memory.watched.missionId ||
    openCount !== memory.watched.openCount;
  return isOpening && !isQuestResolved ? { ...memory, pendingQuest: missionId } : memory;
}

/** The view to save of the place being left, which keeps what it had as the last commit showed it. */
export function viewLeftOf(memory: OutpostMemory, columns: ColumnState, tabs: ShownTabs): OutpostView {
  const { openedAtLoad, watched } = memory;
  return viewToSaveOf(
    memory.view,
    columns,
    {
      ...tabs,
      errandThreadId: watched.openThread,
      questId: watched.missionId,
    },
    memory.isOpeningOwned || isOpeningOwnedOf(openedAtLoad, watched),
  );
}

/** Stands on a place: what it remembers from now on, what brought the columns there, and whether an errand did too. */
export function placeArrived(
  memory: OutpostMemory,
  {
    channelRequest,
    isQuestResolved,
    now,
    place,
    view,
  }: {
    channelRequest: ChannelRequest | null;
    isQuestResolved: boolean;
    now: Watched;
    place: Place;
    /** The place's view as the store holds it. */
    view: OutpostView;
  },
) {
  const isFirst = memory.place === null;
  const { missionId, openThread } = now;
  const isPendingQuest = missionId !== null && memory.pendingQuest === missionId && isQuestResolved;
  const isQuestOpened =
    missionId !== null && (isPendingQuest || (isFirst ? now.openCount > 0 : memory.watched.missionId !== missionId));
  const isErrandOpened =
    openThread !== null && (isFirst ? now.errandOpenCount > 0 : memory.watched.openThread !== openThread);
  const isChannelPointed =
    channelRequest !== null && channelRequest !== memory.takenRequest && channelRequest.isPointingAtChannel;
  const opening: ColumnOpening = isChannelPointed ? "channel" : isQuestOpened ? "quest" : "outpost";
  const next: OutpostMemory = {
    ...memory,
    isOpeningOwned: false,
    openedAtLoad: now,
    pendingQuest: isPendingQuest ? null : memory.pendingQuest,
    place,
    restoringErrand: null,
    restoringQuest: null,
    view,
  };
  return { isErrandOpened, memory: next, opening };
}

/**
 * What the window asked of the channel's place: a press reopens the quest it had open, a pointer shows the channel.
 * Null when there is nothing to take: no new request, or a press that still waits for the quest listing.
 */
export function channelAsked(
  memory: OutpostMemory,
  request: ChannelRequest | null,
  quests: {
    readonly areQuestsListed: boolean;
    readonly missions: ReadonlyArray<Pick<MissionSummary, "id" | "workspaceId">>;
  },
  load: (place: Place) => OutpostView,
) {
  if (request === null || request === memory.takenRequest) return null;
  // The quest listing tells a saved quest from a vanished one: until it loads the press stays pending, and the saved
  // quest stays saved, so it is asked again when the listing arrives.
  if (isPressWaitingOf(request, quests.areQuestsListed)) return null;
  const taken: OutpostMemory = { ...memory, pendingQuest: null, takenRequest: request };
  const { place } = memory;
  if (place === null) return { memory: taken, opening: null, quest: null };
  const view = load(place);
  const opening: ColumnOpening = request.isPointingAtChannel ? "channel" : "outpost";
  const quest = request.isPointingAtChannel ? null : restoredQuestOf(view, quests.missions, place.outpostId);
  // The press is the owner's gesture: what the place shows from here on, a dropped quest included, is saved.
  return {
    memory: { ...taken, isOpeningOwned: true, restoringQuest: quest ?? taken.restoringQuest, view },
    opening,
    quest,
  };
}

/** The memory reopens an errand: its arrival unfolds nothing. */
export const errandReopened = (memory: OutpostMemory, errand: ThreadId): OutpostMemory => ({
  ...memory,
  restoringErrand: errand,
});

/** What the window opened since the columns last looked, with the memory's own openings left out. */
export function windowOpened(memory: OutpostMemory, now: Watched) {
  const previous = memory.watched;
  const { errandOpenCount, errandsRequest, missionId, openCount, openThread } = now;
  const isRestoredQuest = missionId !== null && missionId === memory.restoringQuest;
  const isRestoredErrand = openThread !== null && openThread === memory.restoringErrand;
  const isQuestAnswered =
    missionId !== null && (isRestoredQuest || missionId !== previous.missionId || openCount !== previous.openCount);
  const isErrandAnswered =
    (openThread !== null && (isRestoredErrand || openThread !== previous.openThread)) ||
    errandOpenCount !== previous.errandOpenCount;
  const change = openingChangeOf(previous, now);
  return {
    isErrandOpened: change.isErrandOpened && !isRestoredErrand,
    isErrandsAsked: errandsRequest !== null && errandsRequest !== previous.errandsRequest,
    isExplicitQuestOpening:
      missionId !== previous.missionId || (missionId !== null && openCount !== previous.openCount),
    isQuestOpened: change.isQuestOpened && !isRestoredQuest,
    memory: {
      ...memory,
      restoringErrand: isErrandAnswered ? null : memory.restoringErrand,
      restoringQuest: isQuestAnswered ? null : memory.restoringQuest,
      watched: now,
    },
  };
}

/**
 * What a place shows is kept for it: the quest and errand open in it, its panels' folds, and each tab. Nothing is saved
 * before the columns stand on a place, or while a quest restore is in flight, which is not the place's truth yet.
 */
export function windowShown(
  memory: OutpostMemory,
  now: Omit<Watched, "errandsRequest">,
  columns: ColumnState,
  tabs: ShownTabs,
) {
  const seen: OutpostMemory = { ...memory, saved: now };
  const { place } = memory;
  if (place === null || memory.restoringQuest !== null) return { memory: seen, save: null };
  const kept = isErrandLeftOf(memory.saved, now)
    ? { ...memory.view, errandByQuest: errandsKeptOf(memory.view.errandByQuest, `${now.missionId}`, null) }
    : memory.view;
  const isOpeningOwned = memory.isOpeningOwned || isOpeningOwnedOf(memory.openedAtLoad, now);
  const view = viewToSaveOf(
    kept,
    columns,
    { ...tabs, errandThreadId: now.openThread, questId: now.missionId },
    isOpeningOwned,
  );
  return { memory: { ...seen, isOpeningOwned, view }, save: { place, view } };
}
