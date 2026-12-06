import type { MissionId } from "@outlore/contracts";
import { useMemo } from "react";
import { errandNeedsOwnerOf, missionNeedsOwnerOf } from "./columnHostRules";
import type { useQuestPanes } from "./useQuestPanes";

/**
 * What the host reads of the open quest for the buttons and notches (task 07): its errands by the state they show,
 * whether an errand or the quest itself needs the owner, and the quest the quest column holds, or null while it shows
 * its list (a folded quest column's notch names it).
 */
export function useOpenQuestFacts(quest: ReturnType<typeof useQuestPanes>, shownQuestId: MissionId | null) {
  const errands = useMemo(
    () =>
      quest.threads
        .filter((thread) => thread.parentId !== null)
        .map(({ isArchived, shownState }) => ({ isArchived, state: shownState })),
    [quest.threads],
  );
  const columnQuest = useMemo(() => {
    if (shownQuestId === null) return null;
    const summary = quest.mission ?? quest.detail?.mission ?? null;
    return summary === null ? null : { isRitual: summary.ritual !== null, state: summary.state, title: summary.title };
  }, [quest.detail, quest.mission, shownQuestId]);
  const openMission = quest.mission ?? quest.detail?.mission ?? null;
  return {
    columnQuest,
    errands,
    isErrandUrgent: errandNeedsOwnerOf(errands),
    isQuestUrgent: openMission !== null && missionNeedsOwnerOf(openMission.state),
  };
}
