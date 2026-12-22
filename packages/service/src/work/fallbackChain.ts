import { BackupCompanion } from "@outlore/contracts";
import { Effect, Exit, Schema } from "effect";
import { SqlClient, type SqlError } from "effect/sql";
import { changed, unchanged, type WithFollowUps } from "../command/index.ts";
import { isNotBeingDeletedOf } from "../quests/index.ts";
import { readRows } from "../ritualReads/index.ts";
import { refuseWaitingImages } from "./admission.ts";
import { changeThreadRunner } from "./handover.ts";

// The fallback chain (thread-handover): the ordered Companions a thread hands over to when a turn fails. A thread has
// one chain at a time, from one of two sources that store it differently: a thread's own backup Companions
// (`threads.backups`, step `threads.backup_step`), or, for a Ritual's run errand, the Ritual's fallback Companions
// (`rituals.fallbacks`, step `rituals.fallback_step`). A source is a list, a step, and where the step is kept; one
// walk takes the next Companion that can be taken and passes over the rest.

const decodeBackups = Schema.decodeUnknownSync(Schema.Array(BackupCompanion));

/** One source of a chain: its Companions, the next to try, and where that step is kept. */
type Chain = {
  readonly candidates: ReadonlyArray<BackupCompanion>;
  /** Writes the step after a hand-over, the position past the Companion taken. */
  readonly remember: (step: number) => Effect.Effect<void, SqlError.SqlError, SqlClient.SqlClient>;
  readonly step: number;
  /** What happens when the list is used up; null leaves the thread as it is. */
  readonly whenUsedUp: Effect.Effect<WithFollowUps<null>, SqlError.SqlError, SqlClient.SqlClient> | null;
};

/** A thread's own backups, or null when the thread is gone. */
const backupsOf = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ backups: string; step: number }>`
      SELECT backups, backup_step AS step FROM threads WHERE id = ${threadId} AND ${isNotBeingDeletedOf(sql, "threads")}`;
  if (row === undefined) return null;
  return {
    candidates: decodeBackups(JSON.parse(row.backups)),
    remember: (step) => sql`UPDATE threads SET backup_step = ${step} WHERE id = ${threadId}`.pipe(Effect.asVoid),
    step: row.step,
    whenUsedUp: null,
  } satisfies Chain;
});

/** The fallback Companions of the Ritual whose run is under way and whose run errand the thread is, or null. */
const ritualFallbacksOf = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* readRows({ runThreadId: threadId });
  if (row === undefined || row.lastRunState !== "Underway") return null;
  const candidates = decodeBackups(JSON.parse(row.fallbacks));
  return {
    candidates,
    remember: (step) => sql`UPDATE rituals SET fallback_step = ${step} WHERE id = ${row.id}`.pipe(Effect.asVoid),
    step: row.fallbackStep,
    // Every Companion failed: the run is Failed, and the thread stays as the last failure left it.
    whenUsedUp:
      sql`UPDATE rituals SET last_run_state = 'Failed', fallback_step = ${candidates.length} WHERE id = ${row.id}`.pipe(
        Effect.as(changed(null)),
      ),
  } satisfies Chain;
});

/**
 * Hands the thread over to the first Companion of the chain, from its step on, that can be taken, the line saying why,
 * and moves the step past it. A Companion is passed over when it cannot be taken (a removed account, or a runner that
 * cannot read the images waiting), when it is the thread's runner already, or, with `isOtherAccountRequired`, when it
 * runs on the thread's own harness and account. Unchanged when none is left.
 */
const walk = Effect.fnUntraced(function* (
  threadId: string,
  reason: string,
  chain: Chain,
  isOtherAccountRequired: boolean,
) {
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{ accountId: string | null; harness: string }>`
      SELECT harness, account_id AS accountId FROM threads WHERE id = ${threadId}`;
  for (let index = chain.step; index < chain.candidates.length; index++) {
    const candidate = chain.candidates[index];
    if (candidate === undefined) continue;
    if (isOtherAccountRequired && candidate.harness === thread?.harness && candidate.accountId === thread?.accountId)
      continue;
    const outcome = yield* Effect.exit(
      refuseWaitingImages(threadId, candidate).pipe(
        Effect.andThen(changeThreadRunner(threadId, candidate, { fellBackAfter: reason })),
      ),
    );
    if (!Exit.isSuccess(outcome) || !outcome.value.followUps.isChanged) continue;
    yield* chain.remember(index + 1);
    return { followUps: outcome.value.followUps, value: null } satisfies WithFollowUps<null>;
  }
  return unchanged(null);
});

/**
 * A turn of the thread failed: it carries on with the next Companion of its chain. A Ritual's run errand follows the
 * Ritual's fallbacks, and the run is Failed once they are used up; any other thread follows its own backups and is left
 * as it is when they are used up. The failure that caused the hand-over is given on the line. The value says whether a
 * Companion took the thread over.
 */
export const fallBackAfterFailure = Effect.fnUntraced(function* (threadId: string, reason: string) {
  const ritual = yield* ritualFallbacksOf(threadId);
  const chain = ritual ?? (yield* backupsOf(threadId));
  if (chain === null) return unchanged(false);
  const taken = yield* walk(threadId, reason, chain, false);
  const isTakenOver = taken.followUps.isChanged;
  const ended = isTakenOver || chain.whenUsedUp === null ? taken : yield* chain.whenUsedUp;
  return { followUps: ended.followUps, value: isTakenOver } satisfies WithFollowUps<boolean>;
});

/**
 * The owner answers Switch to a backup Companion at an account's budget (budget-control): the thread's own backups,
 * with the Companions on its own harness and account passed over, since the same budget would hold them again.
 */
export const fallBackAtBudget = Effect.fnUntraced(function* (threadId: string, reason: string) {
  const chain = yield* backupsOf(threadId);
  return chain === null ? unchanged(null) : yield* walk(threadId, reason, chain, true);
});
