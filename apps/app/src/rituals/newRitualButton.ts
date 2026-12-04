import type { WorkspaceChoice, WorkspaceId } from "@outlore/contracts";
import type { RitualFormTarget } from "./ritualFormNavigation";

// Starting a Ritual by hand from a channel (CHG-0954): what the New Ritual button opens, and how the form names the
// Outpost it opened when no folder names it.

/**
 * What the New Ritual button at the head of a channel's Rituals list opens: the form for the Outpost the channel
 * belongs to — named by id, so one tied to no folder keeps its place instead of the Borderlands — or for the
 * Borderlands, where no Outpost is named. Null where the button does not show: a touch device, which starts its
 * Rituals by asking.
 */
export const newRitualButtonTargetOf = (input: {
  isTouch: boolean;
  outpostId: WorkspaceId | null;
  workspaces: ReadonlyArray<WorkspaceChoice>;
}): RitualFormTarget | null => {
  if (input.isTouch) return null;
  const outpost =
    input.outpostId === null ? undefined : input.workspaces.find((workspace) => workspace.id === input.outpostId);
  return {
    kind: "create",
    originMissionId: null,
    outpostId: input.outpostId,
    outpostPath: outpost?.path ?? null,
  };
};

/**
 * What the Ritual form says about the Outpost it was opened from, when that Outpost is named by id and shows as
 * nothing chosen in the form's folder chooser: its name when the listing knows it and it has no folder, and a neutral
 * line while the listing has not said which Outpost it is.
 */
export const outpostSentenceOf = (outpostId: WorkspaceId, workspaces: ReadonlyArray<WorkspaceChoice>): string => {
  const outpost = workspaces.find((workspace) => workspace.id === outpostId);
  if (outpost === undefined) return "This Ritual starts in the outpost it was made in.";
  return outpost.path === null
    ? `This Ritual starts in ${outpost.name}, an outpost with no folder.`
    : `This Ritual starts in ${outpost.name}.`;
};
