import { type BackgroundTaskView, ThreadId } from "@outlore/contracts";
import { Context, Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { type BackgroundTask, Harness, newId } from "../core/index.ts";
import { relaxAfterBackground } from "./lifecycle.ts";

// In-memory registry of background commands currently running on each thread's harness process (Task 41).
// Lost at restart; start-up already returns Waiting threads to Resting.

/** Exact notice written to a thread when its running background work is abandoned (Task 41). */
export const backgroundAbandonedNotice = "Background work was abandoned.";

type TrackedBackgroundTask = BackgroundTask & {
  readonly startedAt: number;
};

/** Result of updating one thread's tracked background tasks. */
export type BackgroundWorkUpdate = {
  readonly hasChanged: boolean;
  readonly hasPreviousTasks: boolean;
  readonly hasTasks: boolean;
};

/** In-memory registry of running background commands keyed by thread identifier. */
export interface BackgroundWorkRegistry {
  /** Forgets the thread's tasks and starts a new epoch, so turns begun before it can no longer report work. */
  readonly clear: (threadId: string) => boolean;
  /** The thread's current epoch: a turn keeps the one it began in and reports its work against it. */
  readonly epochOf: (threadId: string) => number;
  readonly has: (threadId: string) => boolean;
  readonly hasAny: (threadIds: ReadonlyArray<string>) => boolean;
  readonly list: (threadIds: ReadonlyArray<string>) => ReadonlyArray<BackgroundTaskView>;
  /** Updates the thread's tasks; an update carrying a past epoch is from an abandoned process and is ignored. */
  readonly set: (
    threadId: string,
    tasks: ReadonlyArray<BackgroundTask>,
    now: number,
    epoch?: number,
  ) => BackgroundWorkUpdate;
}

const hasSameTasks = (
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
  const epochs = new Map<string, number>();
  return {
    clear: (threadId) => {
      epochs.set(threadId, (epochs.get(threadId) ?? 0) + 1);
      const previous = byThread.get(threadId);
      if (previous === undefined || previous.length === 0) return false;
      byThread.delete(threadId);
      return true;
    },
    epochOf: (threadId) => epochs.get(threadId) ?? 0,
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
    set: (threadId, tasks, now, epoch) => {
      if (epoch !== undefined && epoch !== (epochs.get(threadId) ?? 0))
        return { hasChanged: false, hasPreviousTasks: false, hasTasks: false };
      const previous = byThread.get(threadId) ?? [];
      const startedById = new Map(previous.map((entry) => [entry.id, entry.startedAt]));
      const next: ReadonlyArray<TrackedBackgroundTask> = tasks.map((task) => ({
        ...task,
        startedAt: startedById.get(task.id) ?? now,
      }));
      const hasChanged = !hasSameTasks(previous, next);
      if (next.length === 0) byThread.delete(threadId);
      else byThread.set(threadId, next);
      return { hasChanged, hasPreviousTasks: previous.length > 0, hasTasks: next.length > 0 };
    },
  };
};

/** Writes the abandonment notice when needed and relaxes a Waiting thread after its last background task ends. */
export const finishBackgroundWork = Effect.fnUntraced(function* (
  threadId: string,
  now: number,
  isAbandoned: boolean,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  if (isAbandoned) {
    const sql = yield* SqlClient.SqlClient;
    const id = yield* newId;
    yield* sql`INSERT INTO handovers (id, thread_id, text, at) VALUES (${id}, ${threadId}, ${backgroundAbandonedNotice}, ${now})`;
  }
  yield* relaxAfterBackground(threadId, hasBackgroundWork);
});

/**
 * A halted thread's background work is abandoned: its harness process is retired, closed now when idle and else when
 * its turn ends, so the work can neither run on nor wake the thread for a new turn; its tasks clear and the
 * abandonment line is written. Nothing happens for a thread with no registered work. Callers run it in a transaction.
 */
export const abandonBackgroundWork = Effect.fnUntraced(function* (threadId: string, now: number) {
  const registry = yield* Effect.serviceOption(BackgroundWork);
  if (registry._tag === "None" || !registry.value.has(threadId)) return;
  // The process is retired first, so what it still reports cannot bring the abandoned work back.
  const harness = yield* Effect.serviceOption(Harness);
  if (harness._tag === "Some") harness.value.retireBackgroundWork?.(threadId);
  if (registry.value.clear(threadId)) yield* finishBackgroundWork(threadId, now, true, registry.value.has);
});

/** The service's in-memory registry of running background commands per thread. */
export class BackgroundWork extends Context.Service<BackgroundWork, BackgroundWorkRegistry>()(
  "outlore/BackgroundWork",
) {}

/** Provides a fresh in-memory background-work registry for one service instance. */
export const backgroundWorkLayer = Layer.sync(BackgroundWork, makeBackgroundWork);
