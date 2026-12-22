import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { insertUserMessage } from "./messaging.ts";

// Where a message delivered to a thread came from, and which of them are the owner's own words: the one definition that
// authority (guildmasterProvenance.ts), mention reach, forwarding and a channel's new quest all read.

/**
 * Whether `m`, a messages row, is the owner's own message: not another thread's or an agent's, not the service's
 * message that starts a Ritual's run, and not a suggestion's agent-written text the owner only routed.
 */
export const isOwnerMessageOf = (sql: SqlClient.SqlClient) =>
  sql`m.sender_kind = 'user' AND m.sender_thread_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM ritual_run_messages r WHERE r.message_id = m.id)
    AND NOT EXISTS (SELECT 1 FROM suggested_messages s WHERE s.message_id = m.id)`;

/** The id of the thread's latest turn, running or ended, to use inside a query. */
export const latestTurnOf = (sql: SqlClient.SqlClient, threadId: string) =>
  sql`(SELECT t.id FROM turns t WHERE t.thread_id = ${threadId} ORDER BY t.started_at DESC, t.rowid DESC LIMIT 1)`;

/**
 * Records a suggestion's text as a message in the thread the owner continued it in, marked as the suggestion's: the
 * owner routed it, but an agent wrote it, so it stays out of owner-word authority (mission-coordination, audit SA-06).
 * Callers run it in a transaction.
 */
export const insertSuggestedMessage = Effect.fnUntraced(function* (threadId: string, text: string, isQueued: boolean) {
  const sql = yield* SqlClient.SqlClient;
  const { messageId } = yield* insertUserMessage(threadId, text, isQueued);
  yield* sql`INSERT INTO suggested_messages (message_id) VALUES (${messageId})`;
});

/**
 * The owner's own messages delivered to the thread's turn, oldest first. One written since and still waiting, or kept
 * in the conversation without being given to it (a quest's opening copied into its channel), is never among them.
 */
export const readOwnerMessages = Effect.fnUntraced(function* (threadId: string, turnId: string) {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<{ id: string; sentAt: number; text: string }>`
      SELECT m.id, m.sent_at AS sentAt, m.text FROM messages m
      WHERE m.thread_id = ${threadId} AND m.delivered_turn_id = ${turnId} AND ${isOwnerMessageOf(sql)}
      ORDER BY m.sequence ASC`;
});

/** The texts of those messages. */
export const readOwnerTexts = Effect.fnUntraced(function* (threadId: string, turnId: string) {
  return (yield* readOwnerMessages(threadId, turnId)).map((message) => message.text);
});

/** Whether the running turn is one of the Ritual's runs: its service-made run message was delivered to it. */
export const isRitualRunTurn = Effect.fnUntraced(function* (threadId: string, turnId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ id: string }>`
      SELECT m.id FROM messages m JOIN ritual_run_messages r ON r.message_id = m.id
      WHERE m.thread_id = ${threadId} AND m.delivered_turn_id = ${turnId} LIMIT 1`;
  return rows.length > 0;
});
