import type { MissionId, MissionSummary, WorkspaceId } from "@outlore/contracts";

/**
 * The Outpost the sidebar's New quest starts in: the open quest's, else the one whose page is on show, else the
 * Borderlands (null).
 */
export const startOutpostOf = (
  missions: ReadonlyArray<MissionSummary>,
  outposts: ReadonlyArray<{ readonly id: WorkspaceId }>,
  openMission: MissionId | null,
  shownOutpostId: string | null | undefined,
): WorkspaceId | null => {
  const open = missions.find(({ id }) => id === openMission);
  return open === undefined ? (outposts.find(({ id }) => id === shownOutpostId)?.id ?? null) : open.workspaceId;
};
