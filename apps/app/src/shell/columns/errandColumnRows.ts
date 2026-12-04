import type { ThreadSummary } from "@outlore/contracts";
import { rankedFoldedOf } from "../../conversation/errandRoster";
import type { PanelRow } from "../panelList";

// What the errand column decides with: the rows of its list, and whether its open errand is gone (realm-workspaces, task 05).

/** One errand of the quest's list as a panel row: its shown state for the group, or Archived once it was archived. */
const errandRowOf = (thread: ThreadSummary): PanelRow => ({
  at: thread.lastActivityAt,
  id: thread.id,
  news: thread.lastExchange.reply,
  status: thread.isArchived === true ? "Archived" : thread.shownState,
  title: thread.title,
});

/**
 * The open quest's errands as the column's rows: every errand of its thread tree, nested ones and archived ones
 * included, asides among them, ranked like the sidebar. The quest's own thread is not one, and a Companion's thread
 * lives in a hidden quest of its own, so neither reaches here.
 */
export const errandRowsOf = (threads: ReadonlyArray<ThreadSummary>): ReadonlyArray<PanelRow> =>
  rankedFoldedOf(threads, true)
    .filter((row) => row.thread.parentId !== null)
    .map((row) => errandRowOf(row.thread));

/** The service's answers to reading an errand that no longer exists: its quest's, or its own. */
export const goneErrandAnswers: ReadonlyArray<string> = ["No such mission.", "No such thread in this mission."];

/** Whether an open errand no longer exists, from the failure its read answered with. */
export const isErrandGone = (error: string | null): boolean => error !== null && goneErrandAnswers.includes(error);
