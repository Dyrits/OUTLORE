import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { readThreadKind } from "./threadKind.ts";

// Tracks owner messages sent to an owner quest's top thread that have not yet been answered to its Outpost channel (ADR 0033).

/** Records an unanswered quest request when the target is a non-Ritual owner quest's top thread. */
export const recordQuestRequest = Effect.fnUntraced(function* (messageId: string, missionId: string, threadId: string) {
  const kind = yield* readThreadKind(threadId);
  if (kind !== "quest") return;
  const sql = yield* SqlClient.SqlClient;
  const [ritual] = yield* sql<{ id: string }>`SELECT id FROM rituals WHERE mission_id = ${missionId} LIMIT 1`;
  if (ritual !== undefined) return;
  yield* sql`INSERT OR IGNORE INTO quest_requests (message_id, mission_id, answered_message_id)
    VALUES (${messageId}, ${missionId}, NULL)`;
});

/** Removes a quest request when its queued message is removed before delivery. */
export const removeQuestRequest = Effect.fnUntraced(function* (messageId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`DELETE FROM quest_requests WHERE message_id = ${messageId}`;
});

/** Deletes a quest's request and answer tracking rows when the quest is deleted. */
export const deleteQuestRequestsAndAnswers = Effect.fnUntraced(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`DELETE FROM quest_requests WHERE mission_id = ${missionId}`;
  yield* sql`DELETE FROM quest_answers WHERE mission_id = ${missionId}`;
});
