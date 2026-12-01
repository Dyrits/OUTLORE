import type { ThreadState } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid } from "../core/index.ts";
import { requireChatterDecision } from "./chatter.ts";
import { reopenMission } from "./ending.ts";
import { changed } from "./followUps.ts";
import { canResume, isHeldFor, mayTakeTurn, releaseThread, resumeStopped } from "./lifecycle.ts";
import { insertSuggestedMessage } from "./messageProvenance.ts";
import { isPendingDeliveryOf } from "./pendingMessages.ts";
import { isNotBeingDeletedOf } from "./questVisibility.ts";

/** The owner continues a stopped thread after resolving any chatter pause. */
export const resumeThread = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{
    state: ThreadState;
  }>`SELECT state FROM threads WHERE id = ${threadId} AND ${isNotBeingDeletedOf(sql, "threads")}`;
  if (thread === undefined || !canResume(thread.state)) return yield* invalid("This thread is not stopped.");
  yield* requireChatterDecision(threadId);
  yield* resumeStopped(threadId);
  return changed(null, { threadsToWake: [threadId] });
});

/**
 * What a retry tells a turn that no message started. The failure's own text stays out of it: a harness wrote that, and
 * a turn's input is not the place for text a harness or what it read could shape. The thread still shows the failure.
 */
const retryNote = "Retry: the last turn failed before it finished. Carry on from where the conversation stands.";

/** The owner retries a failed turn or releases a thread held by its missing workspace. */
export const retryThread = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{
    blocker: string | null;
    ending: string | null;
    failure: string | null;
    missionId: string;
    state: ThreadState;
  }>`
              SELECT t.blocker, t.failure, t.state, t.mission_id AS missionId, m.ending FROM threads t JOIN missions m ON m.id = t.mission_id
              WHERE t.id = ${threadId} AND ${isNotBeingDeletedOf(sql, "t")}`;
  // After a failed turn, its messages wait undelivered: Retry runs them again, on the current runner.
  if (thread !== undefined && thread.blocker === null && thread.failure !== null) {
    if (!mayTakeTurn(thread.state)) return yield* invalid("This thread is in a turn or stopped; it cannot retry now.");
    // A turn no message started, such as Claude Code's wake after a background command, leaves nothing waiting to run
    // again: the retry writes a note in the owner's place (never as the owner's own words, SA-06) for the turn to run.
    const [waiting] =
      yield* sql`SELECT 1 FROM messages m WHERE m.thread_id = ${threadId} AND ${isPendingDeliveryOf(sql)} LIMIT 1`;
    if (waiting === undefined) {
      // A Failed thread is not stopped when its quest ends, so the note would reopen the quest unrecorded: reopen it
      // the explicit way, which also writes the journal entry.
      if (thread.ending !== null) yield* reopenMission(thread.missionId);
      const threadsToWake = yield* insertSuggestedMessage(threadId, retryNote, false);
      return changed(null, { threadsToWake });
    }
    return changed(null, { threadsToWake: [threadId] });
  }
  if (thread === undefined || !isHeldFor(thread, "MissingWorkspace"))
    return yield* invalid("This thread has no failed turn and is not waiting on its workspace folder.");
  yield* releaseThread(threadId);
  // Still missing: admit sends it back to Attention.
  return changed(null, { threadsToWake: [threadId] });
});
