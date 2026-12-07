import { type BackgroundTaskView, ThreadId } from "@outlore/contracts";
import { Context, Layer } from "effect";
import type { BackgroundTask } from "../core/index.ts";

// In-memory registry of background commands currently running on each thread's harness process (Task 41).
// Lost at restart; start-up already returns Waiting threads to Resting.

type TrackedBackgroundTask = BackgroundTask & {
  readonly startedAt: number;
};

export type BackgroundWorkUpdate = {
  readonly changed: boolean;
  readonly hadTasks: boolean;
  readonly hasTasks: boolean;
};

export interface BackgroundWorkRegistry {
  readonly clear: (threadId: string) => boolean;
  readonly has: (threadId: string) => boolean;
  readonly hasAny: (threadIds: ReadonlyArray<string>) => boolean;
  readonly list: (threadIds: ReadonlyArray<string>) => ReadonlyArray<BackgroundTaskView>;
  readonly set: (threadId: string, tasks: ReadonlyArray<BackgroundTask>, now: number) => BackgroundWorkUpdate;
}

const sameTasks = (
  previous: ReadonlyArray<TrackedBackgroundTask>,
  next: ReadonlyArray<TrackedBackgroundTask>,
): boolean => {
  if (previous.length !== next.length) return false;
  for (let index = 0; index < previous.length; index += 1) {
    const left = previous[index];
    const right = next[index];
    if (
      left === undefined ||
      right === undefined ||
      left.id !== right.id ||
      left.description !== right.description ||
      left.command !== right.command ||
      left.output !== right.output ||
      left.kind !== right.kind
    )
      return false;
  }
  return true;
};

/** Creates an isolated in-memory registry of running background commands per thread. */
export const makeBackgroundWork = (): BackgroundWorkRegistry => {
  const byThread = new Map<string, ReadonlyArray<TrackedBackgroundTask>>();
  return {
    clear: (threadId) => {
      const previous = byThread.get(threadId);
      if (previous === undefined || previous.length === 0) return false;
      byThread.delete(threadId);
      return true;
    },
    has: (threadId) => (byThread.get(threadId)?.length ?? 0) > 0,
    hasAny: (threadIds) => threadIds.some((threadId) => (byThread.get(threadId)?.length ?? 0) > 0),
    list: (threadIds) => {
      const result: Array<BackgroundTaskView> = [];
      for (const threadId of threadIds) {
        const entries = byThread.get(threadId);
        if (entries === undefined) continue;
        for (const entry of entries) {
          result.push({
            command: entry.command,
            description: entry.description,
            id: entry.id,
            output: entry.output,
            startedAt: entry.startedAt,
            threadId: ThreadId.make(threadId),
          });
        }
      }
      return result;
    },
    set: (threadId, tasks, now) => {
      const previous = byThread.get(threadId) ?? [];
      const startedById = new Map(previous.map((entry) => [entry.id, entry.startedAt]));
      const next: ReadonlyArray<TrackedBackgroundTask> = tasks.map((task) => ({
        ...task,
        startedAt: startedById.get(task.id) ?? now,
      }));
      const changed = !sameTasks(previous, next);
      if (next.length === 0) byThread.delete(threadId);
      else byThread.set(threadId, next);
      return { changed, hadTasks: previous.length > 0, hasTasks: next.length > 0 };
    },
  };
};

/** The service's in-memory registry of running background commands per thread. */
export class BackgroundWork extends Context.Service<BackgroundWork, BackgroundWorkRegistry>()(
  "outlore/BackgroundWork",
) {}

/** Provides a fresh in-memory background-work registry for one service instance. */
export const backgroundWorkLayer = Layer.sync(BackgroundWork, makeBackgroundWork);
