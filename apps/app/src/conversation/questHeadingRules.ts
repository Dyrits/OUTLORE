import type { MissionDetail, ThreadSummary } from "@outlore/contracts";
import { countedOf } from "../foundation/labels";
import { stateLabels } from "../foundation/theme";

// What a quest's heading says on a narrow window: a line under the title, and the chip of its errands.

/** The state a thread's heading shows: its quest's on the quest's own thread, and an errand's as its parent sees it. */
export const shownStateOf = ({ mission, thread, threads }: MissionDetail) =>
  thread.parentId === null
    ? mission.state
    : (threads.find((each) => each.id === thread.id)?.shownState ?? thread.state);

/**
 * The line under a narrow window's title: how the thread stands and where it is, such as "Attention in storefront" or
 * "Underway errand of Release 2.4". A quest in no Outpost is in the Borderlands.
 */
export const questSubtitleOf = (detail: MissionDetail): string => {
  const { mission, thread } = detail;
  if (thread.parentId !== null) return `${stateLabels[shownStateOf(detail)]} errand of ${mission.title}`;
  const place = mission.workspaceName ?? "the Borderlands";
  const kind = mission.ritual === null ? "" : " Ritual";
  return `${stateLabels[mission.state]}${kind} in ${place}`;
};

/**
 * The errands chip's words: how many errands the quest has, the archived ones aside, or just "Errands" where only
 * archived ones are left. Null where it has none at all, so no chip shows.
 */
export const errandsChipOf = (threads: ReadonlyArray<ThreadSummary>): string | null => {
  const errands = threads.filter((thread) => thread.parentId !== null);
  if (errands.length === 0) return null;
  const open = errands.filter((thread) => thread.isArchived !== true).length;
  return open === 0 ? "Errands" : countedOf(open, "errand");
};
