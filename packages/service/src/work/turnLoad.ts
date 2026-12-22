import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { markContextDelivered, releaseContext } from "./companionExchanges.ts";
import { deliverMessages } from "./pendingMessages.ts";
import { markQuestAnswersRead, releaseQuestAnswers } from "./questAnswerContext.ts";

// What a turn takes with it: the messages that waited for it, and what Companions and quests answered since the last one.
// Each is marked with the turn that took it, so what a turn that never counted gives back is decided here alone.

/** Marks everything a starting turn takes. Callers run it in the transaction that admits the turn. */
export const takeTurnLoad = Effect.fnUntraced(function* (
  turnId: string,
  load: {
    readonly exchangeIds: ReadonlyArray<string>;
    readonly messageIds: ReadonlyArray<string>;
    readonly questAnswerIds: ReadonlyArray<string>;
  },
) {
  yield* deliverMessages(load.messageIds, turnId);
  yield* markContextDelivered(load.exchangeIds, turnId);
  yield* markQuestAnswersRead(load.questAnswerIds, turnId);
});

/** What the turn was told of Companions' and quests' answers is told again by the next one. */
const giveBackContext = Effect.fnUntraced(function* (turnId: string) {
  yield* releaseContext(turnId);
  yield* releaseQuestAnswers(turnId);
});

/** A turn whose messages run again, having failed or been cut short by a budget, is told again what it was told. */
export const giveBackTurnLoad = Effect.fnUntraced(function* (turnId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE messages SET delivered_turn_id = NULL WHERE delivered_turn_id = ${turnId}`;
  yield* giveBackContext(turnId);
});

/**
 * A restart replays no message, but what a cut-off turn was told is told again: a possible repeat rather than a silent
 * loss. Runs at start-up, before the turns still recorded as running are marked interrupted.
 */
export const giveBackContextOfRunningTurns = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const running = yield* sql<{ id: string }>`SELECT id FROM turns WHERE status = 'running'`;
  for (const { id } of running) yield* giveBackContext(id);
});
