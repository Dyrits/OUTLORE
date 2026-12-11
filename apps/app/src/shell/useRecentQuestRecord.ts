import type { MissionId } from "@outlore/contracts";
import { useEffect, useRef } from "react";
import { recordRecentQuest } from "./outpostViews";

/** Puts each quest the window opens on the host's list of recently opened quests, which Quick open lists. */
export function useRecentQuestRecord(hostKey: string, missionId: MissionId | null, openCount: number): void {
  // The opening already on the list, so a rerender never records it twice.
  const recorded = useRef<{ missionId: MissionId; openCount: number } | null>(null);
  useEffect(() => {
    if (missionId === null) return;
    const last = recorded.current;
    if (last !== null && last.missionId === missionId && last.openCount === openCount) return;
    recorded.current = { missionId, openCount };
    recordRecentQuest(hostKey, `${missionId}`);
  }, [hostKey, missionId, openCount]);
}
