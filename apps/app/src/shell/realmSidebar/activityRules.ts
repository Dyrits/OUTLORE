import type { MissionId, RealmActivity, RealmActivityRow, ThreadId } from "@outlore/contracts";

/** The activity shown before the host answers: nothing needs the owner and nothing runs. */
export const emptyActivity: RealmActivity = { needsYou: [], running: [] };

/** Opens what a row of Needs you or Running names: an errand inside its quest, or the quest itself. */
export const openActivityRow = (
  row: RealmActivityRow,
  openers: {
    readonly onOpenMission: (missionId: MissionId) => void;
    readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  },
) => {
  if (row.isErrand) openers.onOpenThread(row.missionId, row.threadId);
  else openers.onOpenMission(row.missionId);
};
