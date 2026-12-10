import { Cause, Clock, Effect, Exit, Layer, PubSub } from "effect";
import { SqlClient } from "effect/sql";
import { Changes, hourMillis, invalid, nextRunAfter, notFound } from "../core/index.ts";
import { Commands } from "./commands.ts";
import { insertThread } from "./errandRecording.ts";
import { changed, changedWith, unchanged, type WithFollowUps } from "./followUps.ts";
import { insertMessage } from "./messaging.ts";
import { gatherWakes, type RecordedWakes } from "./recordedWakes.ts";
import { type RitualRow, readRows } from "./ritualRows.ts";
import { scheduleOf } from "./ritualSchedule.ts";
import { decodeCompanion } from "./ritualStore.ts";
import { timedSweep } from "./timedSweep.ts";

// Rituals (rituals): an instruction run on a schedule, or by hand; an entity of its outpost beside the quests
// (CHG-0616). Its conversation — the mission's top thread — is the run history: each run leaves its trigger line
// there, then opens an errand beneath the Ritual, and its result line lands when the errand's turn ends. No thread
// ever takes a turn at the Ritual's top. A failed run falls back through its Ritual's Companion list (fallbackChain.ts).

/** The longest the scheduler sleeps, so a Ritual changed behind its back is still found within the hour. */
const longestSleepMillis = hourMillis;
/** How late a scheduled run may start: one that is later than this was missed while the service was down, and is skipped. */
const graceMillis = 5 * 60 * 1000;
/** The prefix of a scheduled run's trigger line; usage gaps recognise scheduled runs by it. */
export const scheduledRunPrefix = "Ritual · scheduled";

const clockOf = (millis: number) =>
  new Date(millis).toLocaleTimeString("en-GB", { hour: "2-digit", hour12: false, minute: "2-digit" });

/**
 * Starts a run: its trigger line lands in the Ritual's conversation, and the run itself opens an errand beneath the
 * Ritual, on the Ritual's primary Companion, with no backup list of its own; its first message's recorded wake
 * runs it. The Ritual's top thread is never woken — no thread takes a turn there. A manual run that would pile onto a run still
 * Underway is refused, and a scheduled one is skipped.
 */
const beginRun = Effect.fnUntraced(function* (
  row: RitualRow,
  trigger: { readonly kind: "manual" } | { readonly dueAt: number; readonly kind: "scheduled" },
) {
  const sql = yield* SqlClient.SqlClient;
  const isManual = trigger.kind === "manual";
  // One run at a time (CHG-0616): the Ritual waits for the run errand it opened; its own conversation thread gates
  // nothing and rests for good.
  if (row.isRunUnderway === 1) {
    if (isManual) return yield* invalid("This Ritual is still running. Wait for it to end or interrupt it.");
    return;
  }
  const now = yield* Clock.currentTimeMillis;
  const label = isManual ? "Ritual · run by you" : `${scheduledRunPrefix} ${clockOf(trigger.dueAt)}`;
  // The trigger line stays in the conversation without waking it (conversation-only), and its marking keeps it from
  // ever counting as the owner's words or granting mention reach (CHG-0208).
  const triggerId = yield* insertMessage({
    fromThreadId: null,
    isConversationOnly: true,
    isQueued: false,
    isResult: false,
    text: label,
    threadId: row.threadId,
  });
  yield* sql`INSERT INTO ritual_run_messages (message_id, ritual_id) VALUES (${triggerId}, ${row.id})`;
  // The run errand: its opening request wears the trigger and carries the instruction.
  const opened = yield* insertThread({
    anchorMessageId: triggerId,
    // Empty on purpose: a failed run falls back through the Ritual's list, never an errand's own (thread-handover).
    backups: [],
    choice: decodeCompanion(JSON.parse(row.primaryCompanion)),
    isAside: false,
    isOpenedByAgent: false,
    isOwnCopyAsked: false,
    parentId: row.threadId,
    text: `${label}\n\n${row.instruction}`,
    title: label,
  });
  yield* sql`INSERT INTO ritual_run_messages (message_id, ritual_id) VALUES (${opened.messageId}, ${row.id})`;
  yield* sql`UPDATE rituals SET last_run_at = ${now}, last_run_state = 'Underway', fallback_step = 0 WHERE id = ${row.id}`;
});

/** Runs a Ritual now, whatever its schedule and switch. */
export const runRitual = Effect.fnUntraced(function* (ritualId: string) {
  const [row] = yield* readRows({ id: ritualId });
  if (row === undefined) return yield* notFound("No such Ritual.");
  if (row.isOutpostArchived === 1) return yield* invalid("Restore this Ritual's archived outpost before running it.");
  yield* beginRun(row, { kind: "manual" });
  return changed(null);
});

/**
 * A scheduled run that could not start is not lost silently: the Ritual's conversation holds a line with the reason,
 * and the run reads as Failed with no errand (CHG-0616). The owner runs it again by hand, or the next scheduled run
 * starts as usual.
 */
const recordFailedStart = Effect.fnUntraced(function* (row: RitualRow, now: number, cause: Cause.Cause<unknown>) {
  const sql = yield* SqlClient.SqlClient;
  const failure = Cause.squash(cause);
  const reason = failure instanceof Error ? failure.message : String(failure);
  yield* sql`UPDATE rituals SET last_run_at = ${now}, last_run_state = 'Failed', fallback_step = 0 WHERE id = ${row.id}`;
  const messageId = yield* insertMessage({
    fromThreadId: null,
    isConversationOnly: true,
    isQueued: false,
    isResult: false,
    text: `Could not start the scheduled run: ${reason}`,
    threadId: row.threadId,
  });
  yield* sql`INSERT INTO ritual_run_messages (message_id, ritual_id) VALUES (${messageId}, ${row.id})`;
});

/**
 * Runs every Ritual that is on and due, and moves each to its next time. A run later than the grace was missed while the
 * service was down: it is skipped, not caught up.
 */
export const runDueRituals: Effect.Effect<WithFollowUps<null>, never, RecordedWakes | SqlClient.SqlClient> = Effect.gen(
  function* () {
    const sql = yield* SqlClient.SqlClient;
    const now = yield* Clock.currentTimeMillis;
    const rows = (yield* readRows("all")).filter(
      (row) => row.isOn === 1 && row.nextRunAt !== null && row.nextRunAt <= now,
    );
    const nested: Array<WithFollowUps<unknown>> = [];
    for (const row of rows) {
      const dueAt = row.nextRunAt ?? now;
      yield* sql`UPDATE rituals SET next_run_at = ${nextRunAfter(scheduleOf(row.schedule), now)} WHERE id = ${row.id}`;
      if (now - dueAt > graceMillis) continue;
      // Its own savepoint, so a start that fails halfway leaves none of its writes or wakes behind.
      const started = yield* Effect.exit(gatherWakes(sql.withTransaction(beginRun(row, { dueAt, kind: "scheduled" }))));
      if (Exit.isSuccess(started)) nested.push(started.value);
      else yield* recordFailedStart(row, now, started.cause);
    }
    return rows.length === 0 ? unchanged(null) : changedWith(null, nested);
  },
).pipe(Effect.orDie);

/**
 * A turn of a run errand ended: the run is Done, or Interrupted when the errand was stopped. The Ritual's
 * conversation gains the run's result line, which names the errand and how it ended. Any other thread's turns
 * change nothing.
 */
export const finishRitualRun = Effect.fnUntraced(function* (threadId: string, state: "Done" | "Interrupted") {
  const sql = yield* SqlClient.SqlClient;
  // The thread is a run errand only while it sits directly beneath its Ritual's conversation thread.
  const [run] = yield* sql<{ id: string; lastRunState: string | null; title: string; topThreadId: string }>`
      SELECT r.id, r.last_run_state AS lastRunState, e.title, m.top_thread_id AS topThreadId
      FROM threads e JOIN missions m ON m.id = e.mission_id AND m.top_thread_id = e.parent_id
      JOIN rituals r ON r.mission_id = m.id
      WHERE e.id = ${threadId}`;
  if (run === undefined || run.lastRunState !== "Underway") return;
  yield* sql`UPDATE rituals SET last_run_state = ${state} WHERE id = ${run.id}`;
  const messageId = yield* insertMessage({
    fromThreadId: null,
    isConversationOnly: true,
    isQueued: false,
    isResult: false,
    text: `Result from thread "${run.title}" (${threadId}): ${state}`,
    threadId: run.topThreadId,
  });
  yield* sql`INSERT INTO ritual_run_messages (message_id, ritual_id) VALUES (${messageId}, ${run.id})`;
});

/**
 * The scheduler: runs the Rituals that are due, then sleeps until the next one is, waking early on any change, since a
 * Ritual may have been created or edited. It also marks runs the service lost by stopping as interrupted.
 */
export const ritualsLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const commands = yield* Commands;
    const changes = yield* Changes;
    yield* sql`UPDATE rituals SET last_run_state = 'Interrupted' WHERE last_run_state = 'Underway'`.pipe(Effect.orDie);
    const subscription = yield* PubSub.subscribe(changes.pubsub);
    const untilNextRun = Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const [next] = yield* sql<{ at: number | null }>`SELECT MIN(next_run_at) AS at FROM rituals
        WHERE is_on = 1 AND next_run_at IS NOT NULL`;
      if (next?.at == null) return null;
      return Math.max(1, Math.min(next.at - now, longestSleepMillis));
    });
    yield* timedSweep({
      name: "The Ritual scheduler",
      untilNext: untilNextRun,
      wakeOn: PubSub.take(subscription),
      work: commands.run(runDueRituals),
    });
  }),
);
