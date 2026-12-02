import type { MissionSummary, PinQuest } from "@outlore/contracts";

/** What a quest's Pin action is called and asks of the host. */
export type PinAction = { readonly label: "Pin" | "Unpin"; readonly request: typeof PinQuest.Type };

/** The Pin or Unpin action of a quest, or null for an archived quest, whose Pin the archive hides. */
export const pinActionOf = (mission: Pick<MissionSummary, "id" | "pinnedAt" | "state">): PinAction | null => {
  if (mission.state === "Archived") return null;
  const isPinned = mission.pinnedAt !== null && mission.pinnedAt !== undefined;
  return {
    label: isPinned ? "Unpin" : "Pin",
    request: { _tag: "PinQuest", isPinned: !isPinned, missionId: mission.id },
  };
};
