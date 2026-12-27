import type { MissionSummary, ThreadSummary } from "@outlore/contracts";
import { type ErrandEntry, type ErrandStatus, errandRowsOf, errandStatusOf } from "../conversation/errandRoster";

/**
 * The folded ids after the owner presses a heading, a chevron, or an outpost's row: a folded one unfolds, an unfolded one
 * folds, and the others stay as they were. Outposts and Borderlands fold this same way (CHG-0161, CHG-0472).
 */
export const toggledFold = (folded: ReadonlySet<string>, id: string): ReadonlySet<string> => {
  const next = new Set(folded);
  if (!next.delete(id)) next.add(id);
  return next;
};

/** One row of the full quest list: the quest at depth 0, or one of its errands beneath it. */
export type QuestListRow = {
  readonly depth: number;
  /** Whether it has errands beneath it, so it can expand and collapse. */
  readonly hasChildren: boolean;
  /** The quest's id for the quest's row, the thread's for an errand's. */
  readonly id: string;
} & (
  | { readonly status: null; readonly thread: null }
  /** The errand and the one status its line shows; both null for the quest's own row. */
  | { readonly status: ErrandStatus; readonly thread: ErrandEntry }
);

/**
 * The rows the full quest list shows for one quest: the quest, then its errands nested as the sidebar nests them
 * (`errandRowsOf`, with the same setting for agents' threads), unless the quest is collapsed. Its tree is null until read.
 */
export const questListRowsOf = (
  quest: Pick<MissionSummary, "id" | "threadCount">,
  threads: ReadonlyArray<ThreadSummary> | null,
  collapsed: ReadonlySet<string>,
  shouldShowAgentThreads = true,
): ReadonlyArray<QuestListRow> => {
  const own: QuestListRow = { depth: 0, hasChildren: quest.threadCount > 1, id: quest.id, status: null, thread: null };
  if (threads === null || collapsed.has(quest.id)) return [own];
  return [
    own,
    ...errandRowsOf(threads, { collapsed, shouldShowAgentThreads }).map(
      ({ depth, hasChildren, thread }): QuestListRow => ({
        depth,
        hasChildren,
        id: thread.id,
        status: errandStatusOf(thread),
        thread,
      }),
    ),
  ];
};

/** An outpost whose quests the quest list page shows in full. */
export interface OutpostListing {
  readonly id: string;
  readonly name: string;
}
