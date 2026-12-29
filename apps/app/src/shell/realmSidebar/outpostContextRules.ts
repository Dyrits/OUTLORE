import type { MissionId, MissionSummary, WorkspaceId } from "@outlore/contracts";
import type { MenuAction } from "../../ui/actionMenu";

/** Whether the window shows this Outpost, so that archiving it leaves it: the open quest is one of its own, or no quest is open over its channel. */
export const isOutpostOnShow = (
  outpostId: WorkspaceId,
  channelId: string | null | undefined,
  openMission: MissionId | null,
  missions: ReadonlyArray<Pick<MissionSummary, "id" | "workspaceId">>,
) =>
  openMission === null
    ? channelId === outpostId
    : missions.some(({ id, workspaceId }) => id === openMission && workspaceId === outpostId);

/** What a secondary click on an Outpost's heading offers; a move that would go nowhere is left out. */
export const outpostContextActionsOf = (
  outpost: {
    readonly isPinned: boolean;
    readonly moveDownIds: ReadonlyArray<WorkspaceId> | null;
    readonly moveUpIds: ReadonlyArray<WorkspaceId> | null;
  },
  act: {
    readonly archive: () => void;
    readonly newQuest: () => void;
    readonly open: () => void;
    readonly pin: (isPinned: boolean) => void;
    readonly rename: () => void;
    readonly reorder: (workspaceIds: ReadonlyArray<WorkspaceId>) => void;
  },
): MenuAction[] => {
  const { isPinned, moveDownIds, moveUpIds } = outpost;
  return [
    { label: "Open", onPress: act.open },
    { label: "New quest here", onPress: act.newQuest },
    { label: isPinned ? "Unpin" : "Pin", onPress: () => act.pin(!isPinned), startsGroup: true },
    ...(moveUpIds === null ? [] : [{ label: "Move up", onPress: () => act.reorder(moveUpIds) }]),
    ...(moveDownIds === null ? [] : [{ label: "Move down", onPress: () => act.reorder(moveDownIds) }]),
    { label: "Rename…", onPress: act.rename, startsGroup: true },
    { label: "Archive outpost…", onPress: act.archive },
  ];
};
