import { type MissionId, ThreadId, type ThreadSummary } from "@outlore/contracts";
import { type Dispatch, useEffect, useRef, useState } from "react";
import { leafOf, loadArrangement, markArrangementOpened, saveArrangement } from "./arrangement";
import type { Location, NavigationEvent } from "./location";
import { channelId } from "./paneIds";
import { chosenPaneSavedOf, type PhonePaneRow, paneMemoryOf, paneRowsOf, shownPaneSavedOf } from "./phonePanesRules";

/** The quest detail the phone reads while a quest is open, naming and validating its panes. */
export type PhoneQuestDetail = {
  readonly mission: {
    readonly id: MissionId;
    readonly title: string;
    readonly topThreadId: ThreadId;
  };
  readonly threads: ReadonlyArray<ThreadSummary>;
};

/** How the phone keeps one pane of the open quest in step with the device's Arrangement store. */
export type PhonePanesStep = {
  /** Closes the sheet listing a quest's panes, leaving the quest where it is. */
  readonly closeSheet: () => void;
  readonly isSheetOpen: boolean;
  /** Opens one of the sheet's panes, which becomes the most recently used. */
  readonly openPane: (paneId: string) => void;
  readonly sheetRows: ReadonlyArray<PhonePaneRow>;
  readonly sheetTitle: string | null;
};

/**
 * Keeps the phone's single pane of a quest in step with the device's Arrangement (realm-workspaces): a quest opens as
 * the pane it was left on, a tree with several panes opens a sheet listing them, and the pane on show is remembered,
 * never collapsing a saved split.
 */
export function usePhonePanes({
  dispatch,
  hostKey,
  location,
  questDetail,
}: {
  dispatch: Dispatch<NavigationEvent>;
  hostKey: string;
  location: Location;
  questDetail: PhoneQuestDetail | null;
}): PhonePanesStep {
  const { openCount, openMission, openThread } = location;
  const detail =
    questDetail !== null && openMission !== null && questDetail.mission.id === openMission ? questDetail : null;
  const [sheet, setSheet] = useState<{ missionId: MissionId; panes: ReadonlyArray<string> } | null>(null);
  // A sheet belongs to the quest it was opened for, and never lists its panes under another quest's title.
  const shownSheet = sheet !== null && detail !== null && sheet.missionId === detail.mission.id ? sheet : null;
  // The open the pane step has already acted on, so a rerender or a refetch never repeats it.
  const steppedRef = useRef<{ missionId: MissionId; openCount: number } | null>(null);
  const recordedRef = useRef<string | null>(null);

  useEffect(() => {
    if (openMission === null) {
      setSheet(null);
      steppedRef.current = null;
      recordedRef.current = null;
      return;
    }
    const stepped = steppedRef.current;
    if (stepped !== null && stepped.missionId === openMission && stepped.openCount === openCount) return;
    if (detail === null) return;
    const rootPaneId = detail.mission.topThreadId;
    const validPaneIds = new Set([rootPaneId, ...detail.threads.map((thread) => thread.id)]);
    const saved = loadArrangement(hostKey, openMission, validPaneIds);
    markArrangementOpened(hostKey, openMission, {
      arrangement: leafOf(rootPaneId),
      folded: [],
      recency: [rootPaneId],
    });
    steppedRef.current = { missionId: openMission, openCount };
    const memory = paneMemoryOf(saved, rootPaneId);
    setSheet(memory.kind === "sheet" ? { missionId: openMission, panes: memory.panes } : null);
    // The quest opens as it was left; a thread the owner already chose keeps its place.
    if (memory.kind === "restore" && openThread === null) {
      // The quest's own pane only stands in until the restored one lands, so it is never recorded over it.
      recordedRef.current = `${openMission}:${rootPaneId}`;
      dispatch({ id: ThreadId.make(memory.paneId), missionId: openMission, type: "thread" });
    }
  }, [detail, dispatch, hostKey, openCount, openMission, openThread]);

  useEffect(() => {
    if (openMission === null || detail === null) return;
    const paneId = openThread ?? detail.mission.topThreadId;
    const recorded = `${openMission}:${paneId}`;
    if (recordedRef.current === recorded) return;
    // A saved pane the quest no longer lists would stand as a split nothing may collapse; the desktop's channel stays.
    const listedPaneIds = new Set([
      channelId,
      detail.mission.topThreadId,
      ...detail.threads.map((thread) => thread.id),
    ]);
    const record = shownPaneSavedOf(loadArrangement(hostKey, openMission, listedPaneIds), paneId);
    if (record === null) return;
    recordedRef.current = recorded;
    saveArrangement(hostKey, openMission, record);
  }, [detail, hostKey, openMission, openThread]);

  const openPane = (paneId: string) => {
    if (shownSheet === null || openMission === null || detail === null) return;
    const saved = loadArrangement(hostKey, openMission, null);
    if (saved !== null) saveArrangement(hostKey, openMission, chosenPaneSavedOf(saved, paneId));
    setSheet(null);
    // The quest's own pane is the quest with no thread chosen, which keeps the Quests tab lit and one Back to leave.
    const id = paneId === detail.mission.topThreadId ? null : ThreadId.make(paneId);
    dispatch({ id, missionId: openMission, type: "thread" });
  };

  return {
    closeSheet: () => setSheet(null),
    isSheetOpen: shownSheet !== null,
    openPane,
    sheetRows:
      shownSheet !== null && detail !== null
        ? paneRowsOf(shownSheet.panes, detail.threads, detail.mission.topThreadId, detail.mission.title)
        : [],
    sheetTitle: shownSheet !== null && detail !== null ? detail.mission.title : null,
  };
}
