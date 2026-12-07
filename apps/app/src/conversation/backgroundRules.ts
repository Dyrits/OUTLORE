import type { BackgroundTaskView, MissionDetail } from "@outlore/contracts";

// Pure display rules for the `N automatic replies` background-work line above a quest's composer (Task 42).

/** The running background tasks to show above the selected thread's composer (quests only; errands stay reply lines). */
export const backgroundTasksOf = (detail: {
  readonly background?: MissionDetail["background"];
  readonly thread: Pick<MissionDetail["thread"], "id" | "parentId">;
}): ReadonlyArray<BackgroundTaskView> => {
  if (detail.thread.parentId !== null) return [];
  return (detail.background ?? []).filter((task) => task.threadId === detail.thread.id);
};

/** Exact line label for running background tasks. */
export const automaticRepliesLabelOf = (count: number): string =>
  count === 1 ? "1 automatic reply" : `${count} automatic replies`;

/** Read-only detail fields for an expanded background task row. */
export const backgroundTaskDetailsOf = (
  task: Pick<BackgroundTaskView, "command" | "output">,
): {
  readonly command: string | null;
  readonly emptyText: string | null;
  readonly output: string | null;
} => {
  const command = task.command !== null && task.command.trim() !== "" ? task.command : null;
  const output = task.output !== null && task.output.trim() !== "" ? task.output : null;
  return {
    command,
    emptyText: command === null && output === null ? "The harness gives no more." : null,
    output,
  };
};

/** Short human-readable label for how long a background task has been running. */
export const backgroundSinceLabelOf = (startedAt: number, now: number): string => {
  const elapsedSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  if (elapsedSeconds < 5) return "just now";
  if (elapsedSeconds < 60) return `${elapsedSeconds}s ago`;
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  if (elapsedMinutes < 60) return `${elapsedMinutes}m ago`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  return `${elapsedHours}h ago`;
};
