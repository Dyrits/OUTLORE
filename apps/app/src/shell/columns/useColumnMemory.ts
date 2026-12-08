import type { MissionId, ThreadId } from "@outlore/contracts";
import { type Dispatch, type SetStateAction, useEffect, useMemo, useRef } from "react";
import { type QuestTabMemory, useTabRevision } from "../../conversation/questTabMemory";
import { useRealms } from "../../realms";
import type { ChannelTabMemory } from "../channelPane";
import { rememberLastOutpost } from "../lastOutpost";
import type { ChannelRequest } from "../location";
import {
  defaultOutpostView,
  loadOutpostView,
  type OutpostView,
  type Place,
  readErrandPanelOpen,
  recordRecentQuest,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../outpostViews";
import { openingChangeOf, revealedColumnsOf } from "./columnHostRules";
import {
  channelTabOf,
  isOpeningOwnedOf,
  isPressWaitingOf,
  openedColumnsOf,
  questTabOf,
  restoredErrandOf,
  restoredQuestOf,
  viewToSaveOf,
  type WindowOpening,
} from "./columnMemory";
import { type ColumnState, revealedColumn } from "./columnState";
import type { useQuestPanes } from "./useQuestPanes";

// What the columns keep of each Outpost (realm-workspaces, task 07): the per-Outpost memory over the Outpost views
// store. The hook owns the loads, the saves and the window's openings; the host hands it the columns' state to move.

/** What the columns' memory is given: the window's openings, the quest the columns stand on, and the state it moves. */
export type ColumnMemoryInput = {
  /** What the window last asked of the channel's place: an Outpost pressed, or something pointing at the channel. */
  readonly channelRequest: ChannelRequest | null;
  /** The columns' state, which the memory loads and the window's openings move. */
  readonly columns: ColumnState;
  /** A request to bring the errand panel back, from outside the columns; each new object is one. */
  readonly errandsRequest: object | null;
  /** Incremented each time the owner opens an errand, also one that is already open. */
  readonly errandOpenCount: number;
  /** The open quest, or null for the channel and the quest list alone. */
  readonly missionId: MissionId | null;
  /** Opens a quest: the quest panel shows it, from anywhere. */
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Names the errand the open quest has open, or none for its errand list. */
  readonly onOpenThread: (threadId: ThreadId | null) => void;
  /** Incremented each time the owner opens a quest. */
  readonly openCount: number;
  /** The errand the window has open, or null. */
  readonly openThread: ThreadId | null;
  /** What the host reads of the open quest: its Outpost's channel, and its own detail and threads. */
  readonly quest: ReturnType<typeof useQuestPanes>;
  /** The quest column's last tab, which each place keeps. */
  readonly questTabMemory: QuestTabMemory;
  /** Moves the columns' state. */
  readonly setColumns: Dispatch<SetStateAction<ColumnState>>;
  /** Shows or hides the quest column's list, which a quest opening leaves. */
  readonly setQuestListShown: Dispatch<SetStateAction<boolean>>;
  /** The channel column's last tab, which each place keeps. */
  readonly tabMemory: ChannelTabMemory | undefined;
};

/** Keeps what each Outpost had open on this device, and reopens it as it was left, also after a restart (task 07). */
export function useColumnMemory({
  channelRequest,
  columns,
  errandOpenCount,
  errandsRequest,
  missionId,
  onOpenMission,
  onOpenThread,
  openCount,
  openThread,
  quest,
  questTabMemory,
  setColumns,
  setQuestListShown,
  tabMemory,
}: ColumnMemoryInput): void {
  const { activeRealm } = useRealms();
  const tabRevision = useTabRevision();
  const { channel, detail } = quest;
  // The place whose view the host stands on, and the per-Outpost memory of it.
  const placeRef = useRef<Place | null>(null);
  const viewRef = useRef<OutpostView>(defaultOutpostView);
  // A quest or errand the memory itself reopened: the window's watch then reveals nothing, since a press unfolds
  // nothing and a quest's last errand does not bring a closed errand panel back.
  const restoringQuest = useRef<MissionId | null>(null);
  const restoringErrand = useRef<ThreadId | null>(null);
  // What the window opened since the columns last looked, kept so an opening shows its own column.
  const watch = useRef({ errandOpenCount, errandsRequest, missionId, openCount, openThread });
  // What the window had open when the place was loaded, and whether what it shows is the place's truth to save: a
  // place the window opens on with nothing open (Home after a restart) keeps its saved quest until the owner presses
  // the Outpost or opens or closes a quest or errand in it.
  const openedAtLoad = useRef<WindowOpening>({ errandOpenCount, missionId, openCount, openThread });
  const isOpeningOwned = useRef(false);
  const lastChannelRequest = useRef<object | null>(null);
  // An explicit quest opening whose Outpost is not known yet (e.g. an uncached archived quest while ReadMission loads):
  // kept pending across the fallback Borderlands render so it reveals the quest column once its real Outpost resolves.
  const pendingQuestOpening = useRef<MissionId | null>(null);

  const isQuestResolved = quest.mission !== null || detail !== null;
  if (missionId === null) {
    pendingQuestOpening.current = null;
  } else if (
    (placeRef.current === null && openCount > 0) ||
    missionId !== watch.current.missionId ||
    openCount !== watch.current.openCount
  ) {
    if (!isQuestResolved) pendingQuestOpening.current = missionId;
  }

  const place: Place = { hostKey: activeRealm.hostId, outpostId: channel.id, realmId: `${activeRealm.id}` };
  const left = placeRef.current;
  const isSamePlace =
    left !== null &&
    left.hostKey === place.hostKey &&
    left.realmId === place.realmId &&
    left.outpostId === place.outpostId;
  if (!isSamePlace) {
    // The place being left keeps what it had, as the last commit showed it; the place arriving opens as it was left.
    if (left !== null) {
      const isOwned = isOpeningOwned.current || isOpeningOwnedOf(openedAtLoad.current, watch.current);
      saveOutpostView(
        left,
        viewToSaveOf(
          viewRef.current,
          columns,
          {
            channelTab: tabMemory?.current?.tab ?? null,
            errandThreadId: watch.current.openThread,
            questId: watch.current.missionId === null ? null : `${watch.current.missionId}`,
            questTab: questTabMemory.current,
          },
          isOwned,
        ),
      );
    }
    placeRef.current = place;
    restoringQuest.current = null;
    restoringErrand.current = null;
    openedAtLoad.current = { errandOpenCount, missionId, openCount, openThread };
    isOpeningOwned.current = false;
    const view = loadOutpostView(place);
    viewRef.current = view;
    const isPendingQuest = missionId !== null && pendingQuestOpening.current === missionId && isQuestResolved;
    if (isPendingQuest) pendingQuestOpening.current = null;
    const isQuestOpened =
      missionId !== null && (isPendingQuest || (left === null ? openCount > 0 : watch.current.missionId !== missionId));
    const isErrandOpened =
      openThread !== null && (left === null ? errandOpenCount > 0 : watch.current.openThread !== openThread);
    const isChannelPointed =
      channelRequest !== null && channelRequest !== lastChannelRequest.current && channelRequest.isPointingAtChannel;
    const initial = openedColumnsOf(
      view,
      readErrandPanelOpen(),
      isChannelPointed ? "channel" : isQuestOpened ? "quest" : "outpost",
    );
    setColumns(isErrandOpened ? revealedColumn(initial, "errand") : initial);
    // The tabs the place left, restored before its panes mount: the channel reads its memory as it mounts.
    const tab = channelTabOf(view);
    if (tabMemory !== undefined) tabMemory.current = tab === null ? null : { channelId: channel.id, tab };
    questTabMemory.current = questTabOf(view);
  }

  // What the window asked of the channel's place: a press reopens the quest it had open, a pointer shows the channel.
  useEffect(() => {
    if (channelRequest === null || channelRequest === lastChannelRequest.current) return;
    // The quest listing tells a saved quest from a vanished one: until it loads the press stays pending, and the saved
    // quest stays saved, so the effect runs again when the listing arrives.
    if (isPressWaitingOf(channelRequest, quest.areQuestsListed)) return;
    lastChannelRequest.current = channelRequest;
    pendingQuestOpening.current = null;
    const placeOfNow = placeRef.current;
    if (placeOfNow === null) return;
    const view = loadOutpostView(placeOfNow);
    viewRef.current = view;
    // The press is the owner's gesture: what the place shows from here on, a dropped quest included, is saved.
    isOpeningOwned.current = true;
    setColumns(
      openedColumnsOf(view, readErrandPanelOpen(), channelRequest.isPointingAtChannel ? "channel" : "outpost"),
    );
    if (channelRequest.isPointingAtChannel) return;
    const savedQuest = restoredQuestOf(view, quest.missions, placeOfNow.outpostId);
    if (savedQuest !== null) {
      restoringQuest.current = savedQuest;
      onOpenMission(savedQuest);
    }
  }, [channelRequest, onOpenMission, quest.areQuestsListed, quest.missions, setColumns]);

  // A quest chosen shows the errand its owner last opened for it on this device, else its errand list; a closed errand
  // panel stays closed. The quest's own read carries its errands, so the restore waits for it.
  const errandRestoredAt = useRef<{ missionId: MissionId | null; openCount: number } | null>(null);
  // The errands a restore may open: an archived one is still listed, and was put away.
  const threadIds = useMemo(
    () => new Set(quest.threads.filter((thread) => thread.isArchived !== true).map((thread) => `${thread.id}`)),
    [quest.threads],
  );
  useEffect(() => {
    if (missionId === null) return;
    if (openThread !== null) {
      errandRestoredAt.current = { missionId, openCount };
      return;
    }
    const settled = errandRestoredAt.current;
    if (settled !== null && settled.missionId === missionId && settled.openCount === openCount) return;
    if (detail === null) return;
    errandRestoredAt.current = { missionId, openCount };
    const errand = restoredErrandOf(viewRef.current, missionId, threadIds);
    if (errand !== null) {
      restoringErrand.current = errand;
      onOpenThread(errand);
    }
  }, [detail, missionId, onOpenThread, openCount, openThread, threadIds]);

  // Each quest the window opens goes on the host's list of recently opened quests.
  const recordedOpenCount = useRef(0);
  useEffect(() => {
    if (missionId === null || openCount === recordedOpenCount.current) return;
    recordedOpenCount.current = openCount;
    recordRecentQuest(activeRealm.hostId, `${missionId}`);
  }, [activeRealm.hostId, missionId, openCount]);

  // The Outpost the columns stand on is the one the wide window last showed, which its Home opens on (task 09).
  useEffect(() => {
    rememberLastOutpost(
      { hostKey: activeRealm.hostId, realmId: `${activeRealm.id}` },
      { id: channel.id, name: channel.name },
    );
  }, [activeRealm.hostId, activeRealm.id, channel.id, channel.name]);

  // What the window opened since the columns last looked, with the memory's own openings left out.
  useEffect(() => {
    const previous = watch.current;
    watch.current = { errandOpenCount, errandsRequest, missionId, openCount, openThread };
    const isRestoredQuest = missionId !== null && missionId === restoringQuest.current;
    if (missionId !== null && (isRestoredQuest || missionId !== previous.missionId || openCount !== previous.openCount))
      restoringQuest.current = null;
    const isRestoredErrand = openThread !== null && openThread === restoringErrand.current;
    if (
      (openThread !== null && (isRestoredErrand || openThread !== previous.openThread)) ||
      errandOpenCount !== previous.errandOpenCount
    )
      restoringErrand.current = null;
    const change = openingChangeOf(previous, { errandOpenCount, openCount, openThread });
    setColumns((state) =>
      revealedColumnsOf(state, {
        isErrandOpened: change.isErrandOpened && !isRestoredErrand,
        isQuestOpened: change.isQuestOpened && !isRestoredQuest,
      }),
    );
    const isExplicitQuestOpening =
      missionId !== previous.missionId || (missionId !== null && openCount !== previous.openCount);
    setQuestListShown((shown) => (isExplicitQuestOpening ? false : shown));
    if (errandsRequest !== null && errandsRequest !== previous.errandsRequest)
      setColumns((state) => revealedColumn(state, "errand"));
  }, [errandOpenCount, errandsRequest, missionId, openCount, openThread, setColumns, setQuestListShown]);

  // What a place shows is kept for it: the quest and errand open in it, its panels' folds, and each tab. A quest
  // restore in flight is not the place's truth yet, so it waits for the quest to land; a place the window opened on
  // with nothing open keeps its saved quest and errand until the owner opens or closes one (isOpeningOwnedOf).
  // biome-ignore lint/correctness/useExhaustiveDependencies: tabRevision triggers persistence when channel or quest tabs change.
  useEffect(() => {
    const placeOfNow = placeRef.current;
    if (placeOfNow === null || restoringQuest.current !== null) return;
    if (!isOpeningOwned.current)
      isOpeningOwned.current = isOpeningOwnedOf(openedAtLoad.current, {
        errandOpenCount,
        missionId,
        openCount,
        openThread,
      });
    viewRef.current = viewToSaveOf(
      viewRef.current,
      columns,
      {
        channelTab: tabMemory?.current?.tab ?? null,
        errandThreadId: openThread,
        questId: missionId === null ? null : `${missionId}`,
        questTab: questTabMemory.current,
      },
      isOpeningOwned.current,
    );
    saveOutpostView(placeOfNow, viewRef.current);
  }, [columns, errandOpenCount, missionId, openCount, openThread, questTabMemory, tabMemory, tabRevision]);

  // Whether the errand panel is out is one choice for the whole device, whatever quest or Outpost is open.
  useEffect(() => {
    rememberErrandPanelOpen(columns.isErrandPanelOpen);
  }, [columns.isErrandPanelOpen]);
}
