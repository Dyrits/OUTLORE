import type { MissionSummary } from "@outlore/contracts";

/** Whether a mission is an ordinary quest or a scheduled Ritual (CHG-0616). */
export type MissionKind = "Quest" | "Ritual";

/** The kind of a mission summary: Ritual when it carries a Ritual card, otherwise Quest. */
export const missionKindOf = (mission: MissionSummary): MissionKind => (mission.ritual === null ? "Quest" : "Ritual");

/**
 * The missions of one kind that an outpost holds (null for the Borderlands), in the order the service gave.
 * Rank them with `latestFirstOf` for a list.
 */
export const inOutpostOf = (
  missions: ReadonlyArray<MissionSummary>,
  outpostId: string | null,
  kind: MissionKind,
): MissionSummary[] =>
  missions.filter((mission) => mission.workspaceId === outpostId && missionKindOf(mission) === kind);

/** What the phone's menu says a place holds: its quests, its Rituals left out as the desktop's tree leaves them. */
export const questCountNoteOf = (missions: ReadonlyArray<MissionSummary>, outpostId: string | null): string => {
  const { length } = inOutpostOf(missions, outpostId, "Quest");
  return length === 1 ? "1 quest" : `${length} quests`;
};
