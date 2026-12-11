import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { refuseUnansweredExchanges } from "./companionExchanges.ts";
import { recoverThreadStates } from "./lifecycle.ts";
import { releaseQuestAnswersOfRunningTurns } from "./questAnswerContext.ts";

/**
 * Closes what a process that ended mid-turn left open, as the service starts: with nothing running, no thread is left
 * waiting on a thread beneath it.
 */
export const recoverUnfinishedTurns = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const startedAt = yield* Clock.currentTimeMillis;
  // Provisional until the recovery decision is settled: no trustworthy Underway state is left, and nothing is replayed.
  yield* releaseQuestAnswersOfRunningTurns;
  yield* sql`UPDATE turns SET status = 'interrupted', ended_at = ${startedAt} WHERE status = 'running'`;
  yield* recoverThreadStates;
  yield* sql.withTransaction(refuseUnansweredExchanges);
});
