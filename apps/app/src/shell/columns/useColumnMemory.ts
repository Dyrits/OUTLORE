import { useEffect, useRef, useState } from "react";
import { useTabRevision } from "../../conversation/questTabMemory";
import { useRealms } from "../../realms";
import { rememberLastOutpost } from "../lastOutpost";
import {
  loadOutpostView,
  type Place,
  readErrandPanelOpen,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../outpostViews";
import { useRecentQuestRecord } from "../useRecentQuestRecord";
import { revealedColumnsOf } from "./columnHostRules";
import { channelTabOf, openedColumnsOf, questTabOf } from "./columnMemory";
import type { ColumnMemoryInput } from "./columnMemoryInput";
import { revealedColumn } from "./columnState";
import {
  channelAsked,
  initialOutpostMemory,
  isSamePlaceOf,
  placeArrived,
  questAwaited,
  viewLeftOf,
  windowOpened,
  windowShown,
} from "./outpostMemory";
import { useRestoredErrand } from "./useRestoredErrand";

// What the columns keep of each Outpost (realm-workspaces, task 07): the per-Outpost memory over the Outpost views
// store. The hook owns the loads, the saves and the window's openings; the host hands it the columns' state to move.

/** Keeps what each Outpost had open on this device, and reopens it as it was left, also after a restart (task 07). */
export function useColumnMemory(input: ColumnMemoryInput): void {
  const {
    channelRequest,
    columns,
    errandOpenCount,
    errandsRequest,
    missionId,
    onOpenMission,
    openCount,
    openThread,
    quest,
    questTabMemory,
    setColumns,
    setQuestListShown,
    tabMemory,
  } = input;
  const { activeRealm } = useRealms();
  const tabRevision = useTabRevision();
  const { channel, detail } = quest;
  const now = { errandOpenCount, errandsRequest, missionId, openCount, openThread };
  // What the columns remember between two looks at the window; outpostMemory.ts says how each look changes it.
  const [mounted] = useState(() => initialOutpostMemory(now));
  const memory = useRef(mounted);
  const shownTabs = () => ({ channelTab: tabMemory?.current?.tab ?? null, questTab: questTabMemory.current });

  const isQuestResolved = quest.mission !== null || detail !== null;
  memory.current = questAwaited(memory.current, now, isQuestResolved);

  const place: Place = { hostKey: activeRealm.hostId, outpostId: channel.id, realmId: `${activeRealm.id}` };
  if (!isSamePlaceOf(memory.current.place, place)) {
    // The place being left keeps what it had, as the last commit showed it; the place arriving opens as it was left.
    const left = memory.current.place;
    if (left !== null) saveOutpostView(left, viewLeftOf(memory.current, columns, shownTabs()));
    const view = loadOutpostView(place);
    const arrival = placeArrived(memory.current, { channelRequest, isQuestResolved, now, place, view });
    memory.current = arrival.memory;
    const initial = openedColumnsOf(view, readErrandPanelOpen(), arrival.opening);
    setColumns(arrival.isErrandOpened ? revealedColumn(initial, "errand") : initial);
    // The tabs the place left, restored before its panes mount: the channel reads its memory as it mounts.
    const tab = channelTabOf(view);
    if (tabMemory !== undefined) tabMemory.current = tab === null ? null : { channelId: channel.id, tab };
    questTabMemory.current = questTabOf(view);
  }

  useEffect(() => {
    const listing = { areQuestsListed: quest.areQuestsListed, missions: quest.missions };
    const asked = channelAsked(memory.current, channelRequest, listing, loadOutpostView);
    if (asked === null) return;
    memory.current = asked.memory;
    if (asked.opening === null) return;
    setColumns(openedColumnsOf(asked.memory.view, readErrandPanelOpen(), asked.opening));
    if (asked.quest !== null) onOpenMission(asked.quest);
  }, [channelRequest, onOpenMission, quest.areQuestsListed, quest.missions, setColumns]);

  useRestoredErrand(input, memory);
  useRecentQuestRecord(activeRealm.hostId, missionId, openCount);

  // The Outpost the columns stand on is the one the wide window last showed, which its Home opens on (task 09).
  useEffect(() => {
    rememberLastOutpost(
      { hostKey: activeRealm.hostId, realmId: `${activeRealm.id}` },
      { id: channel.id, name: channel.name },
    );
  }, [activeRealm.hostId, activeRealm.id, channel.id, channel.name]);

  // What the window opened since the columns last looked.
  useEffect(() => {
    const opened = windowOpened(memory.current, {
      errandOpenCount,
      errandsRequest,
      missionId,
      openCount,
      openThread,
    });
    memory.current = opened.memory;
    const { isErrandOpened, isQuestOpened } = opened;
    setColumns((state) => revealedColumnsOf(state, { isErrandOpened, isQuestOpened }));
    setQuestListShown((shown) => (opened.isExplicitQuestOpening ? false : shown));
    if (opened.isErrandsAsked) setColumns((state) => revealedColumn(state, "errand"));
  }, [errandOpenCount, errandsRequest, missionId, openCount, openThread, setColumns, setQuestListShown]);

  // What the place shows is kept for it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: tabRevision triggers persistence when channel or quest tabs change.
  useEffect(() => {
    const shown = windowShown(memory.current, { errandOpenCount, missionId, openCount, openThread }, columns, {
      channelTab: tabMemory?.current?.tab ?? null,
      questTab: questTabMemory.current,
    });
    memory.current = shown.memory;
    if (shown.save !== null) saveOutpostView(shown.save.place, shown.save.view);
  }, [columns, errandOpenCount, missionId, openCount, openThread, questTabMemory, tabMemory, tabRevision]);

  // Whether the errand panel is out is one choice for the whole device, whatever quest or Outpost is open.
  useEffect(() => {
    rememberErrandPanelOpen(columns.isErrandPanelOpen);
  }, [columns.isErrandPanelOpen]);
}
