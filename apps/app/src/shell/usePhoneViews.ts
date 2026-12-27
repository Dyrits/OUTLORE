import type { MissionId, ThreadId, ThreadSummary } from "@outlore/contracts";
import { type Dispatch, useEffect, useRef } from "react";
import { errandsKeptOf, restoredErrandOf } from "./errandMemory";
import type { Location, NavigationEvent } from "./location";
import { loadOutpostView, type Place, saveOutpostView } from "./outpostViews";
import { useRecentQuestRecord } from "./useRecentQuestRecord";

/** The quest detail the phone reads while a quest is open, naming the threads it lists. */
export type PhoneQuestDetail = {
  readonly mission: {
    readonly id: MissionId;
    readonly title: string;
    readonly topThreadId: ThreadId;
  };
  readonly threads: ReadonlyArray<ThreadSummary>;
};

/** One quest of the listing, which names the Outpost it belongs to (null for the Borderlands). */
export type ListedQuest = { readonly id: MissionId; readonly workspaceId: string | null };

/**
 * Where a quest's view lives: the Outpost the listing names for it, or the Borderlands when it names none; null while
 * the listing has not arrived or lists the quest nowhere.
 */
export const placeOfQuest = (
  missions: ReadonlyArray<ListedQuest> | null,
  place: { readonly hostKey: string; readonly realmId: string },
  questId: MissionId,
): Place | null => {
  const listed = missions?.find((mission) => mission.id === questId) ?? null;
  if (listed === null) return null;
  return { hostKey: place.hostKey, outpostId: listed.workspaceId, realmId: place.realmId };
};

/**
 * Keeps the phone's single pane of the open quest in step with the device's Outpost views (realm-workspaces, task 10):
 * a quest opens on the errand its owner last opened in it on this device, unless an Inbox row named the quest itself;
 * the errand on show is kept for the quest as it changes, and the quest itself removes it, so the next opening opens on
 * what the owner left.
 */
export function usePhoneViews({
  dispatch,
  hostKey,
  location,
  missions,
  questDetail,
  realmId,
}: {
  dispatch: Dispatch<NavigationEvent>;
  hostKey: string;
  location: Location;
  missions: ReadonlyArray<ListedQuest> | null;
  questDetail: PhoneQuestDetail | null;
  realmId: string;
}): void {
  const { openCount, openMission, openThread, questReturn } = location;
  const detail =
    questDetail !== null && openMission !== null && questDetail.mission.id === openMission ? questDetail : null;
  // The open the restore has already acted on, so a rerender or a refetch never repeats it.
  const steppedRef = useRef<{ missionId: MissionId; openCount: number } | null>(null);
  // The shown thread already kept for the quest, so a rerender or a refetch never records it twice.
  const recordedRef = useRef<string | null>(null);
  // A quest opens on the errand its owner last opened in it on this device; a thread the owner chose keeps its place.
  useEffect(() => {
    if (openMission === null) {
      steppedRef.current = null;
      recordedRef.current = null;
      return;
    }
    const stepped = steppedRef.current;
    if (stepped !== null && stepped.missionId === openMission && stepped.openCount === openCount) return;
    if (detail === null) return;
    // A chosen thread (a link, Quick open) is never replaced, nor the quest an Inbox row named.
    if (openThread !== null || questReturn === "chronicle") {
      steppedRef.current = { missionId: openMission, openCount };
      return;
    }
    const place = placeOfQuest(missions, { hostKey, realmId }, openMission);
    // Without a place nothing is decided yet: the listing's arrival retries the restore.
    if (place === null) return;
    steppedRef.current = { missionId: openMission, openCount };
    const errand = restoredErrandOf(loadOutpostView(place), openMission, detail.threads);
    if (errand === null) return;
    // The quest itself only stands in until the restored errand lands, so it is never recorded over it.
    recordedRef.current = `${place.outpostId}:${openMission}:${detail.mission.topThreadId}`;
    dispatch({ id: errand, missionId: openMission, type: "thread" });
  }, [detail, dispatch, hostKey, missions, openCount, openMission, openThread, questReturn, realmId]);

  // The errand on show is kept for the quest in its Outpost's view, and the quest itself removes it.
  useEffect(() => {
    if (openMission === null || detail === null) return;
    const place = placeOfQuest(missions, { hostKey, realmId }, openMission);
    if (place === null) return;
    const shown = openThread ?? detail.mission.topThreadId;
    const recorded = `${place.outpostId}:${openMission}:${shown}`;
    if (recordedRef.current === recorded) return;
    const isQuestItself = shown === detail.mission.topThreadId;
    // A thread the quest no longer lists is not its errand to keep.
    if (!isQuestItself && !detail.threads.some((thread) => `${thread.id}` === shown)) return;
    recordedRef.current = recorded;
    const view = loadOutpostView(place);
    const questKey = `${openMission}`;
    const earlier = view.errandByQuest;
    const kept = Object.hasOwn(earlier, questKey) ? earlier[questKey] : null;
    if (isQuestItself ? kept === null : kept === `${shown}`) return;
    const errandByQuest = errandsKeptOf(earlier, questKey, isQuestItself ? null : `${shown}`);
    saveOutpostView(place, { ...view, errandByQuest });
  }, [detail, hostKey, missions, openMission, openThread, realmId]);

  useRecentQuestRecord(hostKey, openMission, openCount);
}
