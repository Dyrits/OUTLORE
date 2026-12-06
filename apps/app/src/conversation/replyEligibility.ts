import type { ThreadSummary } from "@outlore/contracts";

/**
 * Whether a conversation offers Reply on its messages (0.3.1 design, CHG-0954): a quest's own conversation only — an
 * errand's pane and a Ritual's own conversation have none — and in a window with no sidebar, which already offers the
 * way to point the quest at a message. The channel keeps its own Reply whatever the window shows.
 */
export const canReplyOf = (
  thread: Pick<ThreadSummary, "parentId">,
  canTakeTurns: boolean,
  hasSidebar: boolean,
): boolean => thread.parentId === null && canTakeTurns && !hasSidebar;
