import type { MissionSummary, WorkspaceId } from "@outlore/contracts";

// Moving a quest to an outpost, or out of its outpost (mission-tracking, Quest placement and moves): what a move means and
// what the owner is asked to confirm. Nothing here moves a quest; the service does, once the owner confirms.

/** A place a quest can be moved to: an outpost, or null id for no outpost at all. */
export interface Destination {
  readonly id: WorkspaceId | null;
  readonly name: string;
}

/** No outpost, as a destination: the quest is then listed with the outposts, in none of them. */
export const noOutpostDestination: Destination = { id: null, name: "no outpost" };

/** The name of the place a quest stands in now. */
export const sourceNameOf = (mission: Pick<MissionSummary, "workspaceName">): string =>
  mission.workspaceName ?? noOutpostDestination.name;

/** What the owner confirms before a move, naming the source and the destination and the change of lore. */
export interface MoveConfirmation {
  readonly body: string;
  readonly title: string;
}

/**
 * The confirmation for moving a quest, or null when it already stands there and nothing changes. The words name only the
 * outpost lore the quest loses and the outpost lore it gains: a quest in no outpost has none to lose or gain.
 */
export const moveConfirmationOf = (
  mission: Pick<MissionSummary, "title" | "workspaceId" | "workspaceName">,
  destination: Destination,
): MoveConfirmation | null => {
  if (mission.workspaceId === destination.id) return null;
  const source = sourceNameOf(mission);
  const lore = [
    mission.workspaceId === null ? null : `The lore shared in ${source} will no longer be available to them.`,
    destination.id === null ? null : `The lore shared in ${destination.name} will be.`,
  ].filter((line) => line !== null);
  return {
    body: [
      destination.id === null
        ? `The quest and all its errands leave ${source} and are in no outpost.`
        : `The quest and all its errands move from ${source} to ${destination.name}.`,
      `${lore.join(" ")} Lore is not copied.`,
      "Its conversation, journal, and own lore stay with the quest. Files, edits, and branches stay where they are.",
    ].join("\n\n"),
    title:
      destination.id === null
        ? `Take "${mission.title}" out of ${source}?`
        : `Move "${mission.title}" to ${destination.name}?`,
  };
};
