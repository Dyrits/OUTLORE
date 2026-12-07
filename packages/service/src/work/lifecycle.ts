import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { touchMission } from "../core/index.ts";
import { BackgroundWork } from "./backgroundWork.ts";
import { changed, unchanged } from "./followUps.ts";
import { isNotBeingDeletedOf } from "./questVisibility.ts";
import { type HoldReason, isAtWorkOf, isHeldForOf, isWaitingInTurnOf } from "./threadStatus.ts";
import type { MainTurnScope } from "./turnScopes.ts";

// The thread lifecycle: the one module that writes a thread's state and blocker and answers what each state
// allows (thread-tree, Thread states). Status predicates and SQL fragments live in threadStatus.ts and are
// re-exported here. Transitions run inside the caller's transaction; the command that calls one returns what
// follows it (commands.ts), and `makeLifecycle` owns cancelling a thread's turn outside any transaction.

export {
  canResume,
  canResumeOf,
  canRetry,
  canRetryOf,
  type HoldReason,
  isAtWork,
  isAtWorkOf,
  isHeldFor,
  isHeldForOf,
  isRunning,
  isRunningOf,
  isWaitingInTurn,
  isWaitingInTurnOf,
  maxOwnerDepth,
  maySweep,
  maySweepOf,
  mayTakeTurn,
  mayTakeTurnOf,
  type ThreadStatus,
  threadActionsOf,
} from "./threadStatus.ts";

/**
 * Parents left Waiting with nothing active beneath them become Resting, up the tree from the given thread.
 * Callers run it in a transaction.
 */
export const relaxAncestors = Effect.fnUntraced(function* (
  threadId: string,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  // Every caller relaxes the same way: a quest with background work running on its process stays Waiting.
  const registry = hasBackgroundWork === null ? yield* Effect.serviceOption(BackgroundWork) : null;
  const hasWork = hasBackgroundWork ?? (registry?._tag === "Some" ? registry.value.has : null);
  let current: string | null = threadId;
  while (current !== null) {
    const [row]: ReadonlyArray<{ parentId: string | null }> = yield* sql<{
      parentId: string | null;
    }>`SELECT parent_id AS parentId FROM threads WHERE id = ${current}`;
    const parentId: string | null = row?.parentId ?? null;
    if (parentId === null) return;
    if (hasWork?.(parentId) === true) return;
    const [parent] = yield* sql<{ state: string; active: number }>`
        SELECT state, (SELECT COUNT(*) FROM threads c WHERE c.parent_id = ${parentId}
          AND ${isAtWorkOf(sql, "c")}) AS active
        FROM threads WHERE id = ${parentId}`;
    if (parent?.state !== "Waiting" || parent.active > 0) return;
    yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${parentId}`;
    current = parentId;
  }
});

/**
 * Returns a Waiting thread to Resting after its last background task ends with no turn running,
 * unless a thread beneath it is still at work (Task 41).
 */
export const relaxAfterBackground = Effect.fnUntraced(function* (
  threadId: string,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ state: string; active: number }>`
    SELECT state, (SELECT COUNT(*) FROM threads c WHERE c.parent_id = ${threadId}
      AND ${isAtWorkOf(sql, "c")}) AS active
    FROM threads WHERE id = ${threadId}`;
  if (row?.state !== "Waiting" || row.active > 0) return;
  yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${threadId}`;
  yield* relaxAncestors(threadId, hasBackgroundWork);
});

/** A turn starts: the thread is Underway and its last failure clears. */
export const startRunning = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Underway', failure = NULL WHERE id = ${threadId}`;
});

/**
 * A turn ends: the thread is Fulfilled if it reported its result in it, Waiting with work still at work
 * beneath it or background commands running on its process, otherwise Resting; its parents relax. Only the thread's
 * main scope may end it, and keep a session as the thread's own (work/turnScopes.ts): a run beside the main turn has
 * a session of its own.
 */
export const endTurn = Effect.fnUntraced(function* (
  scope: MainTurnScope,
  sessionId: string | null,
  hasBackgroundWork = false,
  hasThreadBackgroundWork: ((id: string) => boolean) | null = null,
) {
  const { threadId } = scope;
  const turnId = scope.turn.turnId;
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ reportedTurnId: string | null; active: number }>`
      SELECT reported_turn_id AS reportedTurnId,
        (SELECT COUNT(*) FROM threads c WHERE c.parent_id = ${threadId} AND ${isAtWorkOf(sql, "c")})
          AS active
      FROM threads WHERE id = ${threadId}`;
  const state =
    row?.reportedTurnId === turnId ? "Fulfilled" : (row?.active ?? 0) > 0 || hasBackgroundWork ? "Waiting" : "Resting";
  yield* sql`UPDATE threads SET state = ${state}, session_id = ${sessionId}, failure = NULL WHERE id = ${threadId}`;
  yield* relaxAncestors(threadId, hasThreadBackgroundWork);
});

/** A turn fails: the thread shows Failed with the reason; its parents relax. */
export const failTurn = Effect.fnUntraced(function* (threadId: string, reason: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Failed', failure = ${reason} WHERE id = ${threadId}`;
  yield* relaxAncestors(threadId);
});

/** An Underway thread asks the owner inside its turn and waits in Attention. */
export const holdInTurn = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Attention' WHERE id = ${threadId} AND state = 'Underway'`;
});

/** The owner answered inside the turn: the thread is Underway again once no question or suggestion stays open. */
export const resumeInTurn = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Underway'
      WHERE id = ${threadId} AND ${isWaitingInTurnOf(sql, "threads")}
        AND NOT EXISTS (SELECT 1 FROM questions WHERE thread_id = ${threadId} AND outcome IS NULL)
        AND NOT EXISTS (SELECT 1 FROM suggestions WHERE thread_id = ${threadId} AND outcome IS NULL)`;
});

/** A thread about to start a turn waits in Attention for a reason outside any turn instead. */
export const holdThread = Effect.fnUntraced(function* (threadId: string, reason: HoldReason) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Attention', blocker = ${reason}
      WHERE id = ${threadId} AND state != 'Stopped' AND ${isNotBeingDeletedOf(sql, "threads")}`;
});

/**
 * Holds the thread a question shows on, such as a budget stop's, unless it works, has failed, or already
 * waits on the owner for another reason: the question still shows on it, and its own state stays.
 */
export const holdQuestionHolder = Effect.fnUntraced(function* (threadId: string, reason: HoldReason) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Attention', blocker = ${reason}
      WHERE id = ${threadId} AND state NOT IN ('Stopped', 'Underway', 'Failed') AND ${isNotBeingDeletedOf(sql, "threads")}
        AND (blocker IS NULL OR blocker = ${reason})`;
});

/** Releases a held thread, which becomes Resting and runs its kept messages once woken. */
export const releaseThread = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Resting', blocker = NULL WHERE id = ${threadId}`;
});

/** Releases the threads held only by chatter pauses since resolved; other reasons and Stop still win. */
export const releaseResolvedChatter = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Resting', blocker = NULL
    WHERE ${isHeldForOf(sql, "Chatter", "threads")} AND NOT EXISTS (
      SELECT 1 FROM chatter WHERE pause_id IS NOT NULL AND (first_id = threads.id OR second_id = threads.id))`;
});

/** A Stopped thread continues: it becomes Resting and runs its kept messages once woken. */
export const resumeStopped = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${threadId}`;
});

/**
 * At startup no turn runs: threads left Underway, Waiting, or waiting inside a turn become Resting; those
 * held for a reason outside any turn keep waiting (provisional until recovery is settled: work-in-progress,
 * Open questions).
 */
export const recoverThreadStates = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  // Deletion commits records before removing files. Surviving rows still own all their files and can
  // be offered again after a crash between marking, erasing, and rollback compensation.
  yield* sql`UPDATE threads SET is_deleting = 0, state = 'Stopped', blocker = NULL WHERE is_deleting = 1`;
  yield* sql`UPDATE threads SET state = 'Resting'
    WHERE state IN ('Underway', 'Waiting') OR ${isWaitingInTurnOf(sql, "threads")}`;
});

/**
 * Invalidates active turns before cancellation so late output cannot change a paused or stopped thread.
 * Stopping also returns each parent left Waiting with nothing at work beneath it to Resting (thread-tree,
 * Thread states), whichever path stops the threads. The command that halts threads returns them as turns to
 * cancel.
 */
export const haltThreads = Effect.fn("haltThreads")(function* (
  ids: ReadonlyArray<string>,
  state: "Stopped" | "Attention" | "Resting",
  attentionBlocker: "Chatter" | "Budget" = "Chatter",
) {
  const sql = yield* SqlClient.SqlClient;
  if (ids.length === 0) return;
  const now = yield* Clock.currentTimeMillis;
  yield* sql`UPDATE turns SET status = 'stopped', ended_at = ${now}
    WHERE thread_id IN ${sql.in(ids)} AND status = 'running'`;
  yield* sql`UPDATE threads SET state = ${state}, generation = generation + 1,
    blocker = ${state === "Attention" ? attentionBlocker : null} WHERE id IN ${sql.in(ids)}`;
  if (state !== "Attention") for (const id of ids) yield* relaxAncestors(id);
});

/** The mission a thread belongs to, or null for an unknown thread. */
export const readMissionIdOf = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ missionId: string }>`SELECT mission_id AS missionId FROM threads WHERE id = ${threadId}`;
  return row?.missionId ?? null;
});

/**
 * The owner or a harness stops a thread: its turn is invalidated and it returns to Resting; its turn is then
 * cancelled and the mission's waiting threads may take the freed slot. Nothing follows for an unknown thread.
 */
export const stopThread = Effect.fn("stopThread")(function* (threadId: string) {
  const missionId = yield* readMissionIdOf(threadId);
  if (missionId === null) return unchanged(null);
  const sql = yield* SqlClient.SqlClient;
  const pauses =
    yield* sql`SELECT 1 FROM chatter WHERE pause_id IS NOT NULL AND (first_id = ${threadId} OR second_id = ${threadId})`;
  yield* haltThreads([threadId], pauses.length > 0 ? "Attention" : "Resting");
  yield* touchMission(missionId, yield* Clock.currentTimeMillis);
  return changed(null, { missionsToWake: [missionId], turnsToCancel: [threadId] });
});

/** Owns cancelling threads' turns without holding a database transaction while a harness exits. */
export const makeLifecycle = (dependencies: {
  /** Withdraws everything the thread waits on the owner for. */
  readonly withdraw: (id: string) => Effect.Effect<void>;
  readonly cancelTurn: (id: string) => Effect.Effect<void>;
  readonly clearDraft: (id: string) => Effect.Effect<void>;
}) => {
  const { withdraw, cancelTurn, clearDraft } = dependencies;
  const cancel = Effect.fn("cancelThreads")(function* (ids: ReadonlyArray<string>) {
    for (const id of ids) {
      yield* cancelTurn(id);
      yield* withdraw(id);
      yield* clearDraft(id);
    }
  });
  return { cancel };
};
