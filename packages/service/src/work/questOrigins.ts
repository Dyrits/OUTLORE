import { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { ensureGuildmaster } from "./guildmasterPlace.ts";
import { insertMessage } from "./messaging.ts";
import { isNotBeingDeletedOf, isQuestKindOf } from "./questVisibility.ts";

/** Puts the quest's originating message in its channel, keeping an existing anchor's identity. */
export const placeQuestOrigin = Effect.fnUntraced(function* (
  threadId: string,
  opening?: string,
  options?: { readonly allowArchivedRealm?: boolean },
) {
  const sql = yield* SqlClient.SqlClient;
  const [quest] = yield* sql<{ outpostId: string | null; messageId: string | null; realmId: string }>`
    SELECT t.workspace_id AS outpostId, t.anchor_message_id AS messageId, m.realm_id AS realmId
    FROM threads t JOIN missions m ON m.id = t.mission_id WHERE t.id = ${threadId}`;
  if (quest === undefined || (quest.messageId === null && opening === undefined)) return;
  const channel = yield* ensureGuildmaster(quest.outpostId, RealmId.make(quest.realmId), options);
  if (quest.messageId === null) {
    if (opening === undefined) return;
    const { messageId } = yield* insertMessage({
      fromThreadId: null,
      isConversationOnly: true,
      isQueued: false,
      isResult: false,
      text: opening,
      threadId: channel.threadId,
    });
    yield* sql`UPDATE threads SET anchor_message_id = ${messageId} WHERE id = ${threadId}`;
    return;
  }
  yield* sql`UPDATE messages
    SET thread_id = ${channel.threadId}, mission_id = ${channel.missionId}, is_conversation_only = 1, is_queued = 0,
      sequence = (SELECT COALESCE(MAX(sequence), 0) + 1 FROM messages WHERE thread_id = ${channel.threadId})
    WHERE id = ${quest.messageId} AND thread_id <> ${channel.threadId}`;
});

/**
 * Moves the origin message of each Borderlands quest whose anchor sits in another Realm's Borderlands channel into its
 * own Realm's Borderlands channel. Safe to run repeatedly at start-up (ADR 0032).
 */
export const repairBorderlandsOrigins = Effect.fnUntraced(function* () {
  const sql = yield* SqlClient.SqlClient;
  const misplaced = yield* sql<{ threadId: string }>`
    SELECT top.id AS threadId
    FROM missions m
    JOIN threads top ON top.id = m.top_thread_id
    JOIN messages anchor ON anchor.id = top.anchor_message_id
    JOIN missions channel ON channel.id = anchor.mission_id
    WHERE ${isQuestKindOf(sql, "owner", "m")}
      AND ${isNotBeingDeletedOf(sql, "top")}
      AND top.workspace_id IS NULL
      AND ${isQuestKindOf(sql, "chronicler", "channel")}
      AND channel.chronicler_channel LIKE 'borderlands:%'
      AND channel.realm_id <> m.realm_id
    ORDER BY m.created_at ASC, m.id ASC`;
  for (const row of misplaced) {
    yield* placeQuestOrigin(row.threadId, undefined, { allowArchivedRealm: true });
  }
});

/**
 * Leaves the owner's first message of a quest or errand no Reply started in its parent conversation, where it becomes the
 * thread's anchor: a quest's goes to its channel, an errand's to its quest. It is conversation only, so it wakes and
 * tells no one; the thread answers it. A thread that has an anchor already has its place.
 */
export const copyOpeningToParent = Effect.fnUntraced(function* (threadId: string, text: string) {
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{ anchorId: string | null; isGuildmaster: number; parentId: string | null }>`
    SELECT t.anchor_message_id AS anchorId, t.parent_id AS parentId, ${isQuestKindOf(sql, "chronicler")} AS isGuildmaster
    FROM threads t JOIN missions m ON m.id = t.mission_id WHERE t.id = ${threadId}`;
  if (thread === undefined || thread.anchorId !== null || thread.isGuildmaster === 1) return;
  if (thread.parentId === null) return yield* placeQuestOrigin(threadId, text);
  const { messageId } = yield* insertMessage({
    fromThreadId: null,
    isConversationOnly: true,
    isQueued: false,
    isResult: false,
    text,
    threadId: thread.parentId,
  });
  yield* sql`UPDATE threads SET anchor_message_id = ${messageId} WHERE id = ${threadId}`;
});

/** Whether no message has been written in the thread yet, as in a quest or errand a Reply or a New quest opened empty. */
export const isUnwritten = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM messages WHERE thread_id = ${threadId}`;
  return row?.count === 0;
});
