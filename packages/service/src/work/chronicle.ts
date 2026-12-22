import type { ChronicleItem, RealmId } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { changed, unchanged } from "../command/index.ts";
import {
  endedStandings,
  isErrandShownOf,
  isQuestKindOf,
  isQuestStandingOf,
  isVisibleQuestOf,
  questsFrom,
} from "../quests/index.ts";
import { isFailedOf, isInAttentionOf } from "./threadStatus.ts";

/** One row of the feed, with SQLite's numbers for what the contract reads as a boolean. */
type ChronicleRow = Omit<ChronicleItem, "isUnread"> & { readonly isUnread: number };

/** Whether an event at `eventAt` happened after the owner last read the thread at `readAt` (CHG-0831). */
export const isUnreadAtOf = (sql: SqlClient.SqlClient, eventAt: string, readAt: string | number) =>
  typeof readAt === "number"
    ? sql`(${sql.literal(eventAt)} > ${readAt})`
    : sql.literal(`(${eventAt} > COALESCE(${readAt}, 0))`);

/** When thread `t` last did anything the owner could see: its newest message, or else its quest's last activity; as SQL text. */
export const lastThreadActivityAtOf = (thread = "t", mission = "m") =>
  `COALESCE((SELECT MAX(sent_at) FROM messages WHERE thread_id = ${thread}.id), ${mission}.last_activity_at)`;

/** An errand `t` the owner can open in a quest `m` still going: what asks for the owner is never in an ended quest. */
const openQuestsErrandOf = (sql: SqlClient.SqlClient) =>
  sql`${isQuestKindOf(sql, "owner")} AND ${isQuestStandingOf(sql, ["open"])} AND ${isErrandShownOf(sql)}`;

/**
 * The Chronicle's feed and record (CHG-0569, conversation-panes): what asks for the owner across outposts and the
 * Borderlands — unread replies and results, open Attention requests, failures — each with its unread state, beside
 * the routine events of History. One attention update per conversation: replies and results group into one entry
 * counting its messages, and a waiting or failed conversation appears once, whatever its age, so a standing request
 * can never duplicate itself. Reading a conversation (thread_reads) is what turns its markers read.
 */
export const readChronicle = Effect.fnUntraced(function* (realmId: RealmId | null = null) {
  const sql = yield* SqlClient.SqlClient;
  // Every item names its Realm, so the feed is narrowed once, before the cut to 150; SQLite pushes the test into each branch of the items, where it reads the Realm's rows by their index (a parameter that may be null would not).
  const realmFilter = realmId === null ? sql`` : sql`WHERE items.realm_id = ${realmId}`;
  const rows = yield* sql<ChronicleRow>`
    WITH items AS (
      SELECT 'outpost:' || id AS id, 'OutpostOpened' AS kind, name AS title, created_at AS at, 1 AS count, 0 AS isUnread,
        NULL AS messageId, NULL AS missionId, NULL AS threadId, id AS outpostId, realm_id FROM workspaces WHERE archived_at IS NULL
      UNION ALL
      SELECT 'quest:' || m.id, 'QuestOpened', m.title, m.created_at, 1, 0, NULL, m.id, NULL, top.workspace_id, m.realm_id
        FROM ${questsFrom(sql)} WHERE ${isVisibleQuestOf(sql)}
      UNION ALL
      SELECT 'end:' || m.id, CASE WHEN ${isQuestStandingOf(sql, ["done"])} THEN 'Finished' ELSE 'Archived' END, m.title,
        COALESCE(m.done_at, m.last_activity_at), 1, 0, NULL, m.id, NULL, NULL, m.realm_id
        FROM ${questsFrom(sql)} WHERE ${isVisibleQuestOf(sql, endedStandings)}
      UNION ALL
      SELECT 'move:' || x.id, 'Moved', m.title, x.at, 1, 0, NULL, x.mission_id, NULL, x.to_workspace_id, m.realm_id
        FROM quest_moves x JOIN missions m ON m.id = x.mission_id
      UNION ALL
      SELECT 'replies:' || t.id, 'Replies', t.title, MAX(ms.sent_at), COUNT(*), 1,
        (SELECT id FROM messages newest WHERE newest.thread_id = t.id AND newest.sender_kind IN ('agent', 'thread')
           AND ${isUnreadAtOf(sql, "newest.sent_at", "r.read_at")} ORDER BY newest.sent_at DESC, newest.sequence DESC LIMIT 1),
        m.id, t.id, t.workspace_id, m.realm_id
        FROM threads t
          JOIN missions m ON m.id = t.mission_id
          LEFT JOIN thread_reads r ON r.thread_id = t.id
          JOIN messages ms ON ms.thread_id = t.id AND ms.sender_kind IN ('agent', 'thread')
            AND ${isUnreadAtOf(sql, "ms.sent_at", "r.read_at")}
        WHERE ${openQuestsErrandOf(sql)}
        GROUP BY t.id
      UNION ALL
      SELECT 'waiting:' || t.id, 'Waiting', t.title, MAX(q.asked_at), 1,
        ${isUnreadAtOf(sql, "MAX(q.asked_at)", "MAX(r.read_at)")}, NULL, m.id, t.id, t.workspace_id, m.realm_id
        FROM threads t
          JOIN missions m ON m.id = t.mission_id
          JOIN questions q ON q.thread_id = t.id AND q.outcome IS NULL
          LEFT JOIN thread_reads r ON r.thread_id = t.id
        WHERE ${isInAttentionOf(sql)} AND ${openQuestsErrandOf(sql)}
        GROUP BY t.id
      UNION ALL
      SELECT 'failed:' || t.id, 'Failed', t.title,
        ${sql.literal(lastThreadActivityAtOf())}, 1,
        ${isUnreadAtOf(sql, lastThreadActivityAtOf(), "MAX(r.read_at)")},
        NULL, m.id, t.id, t.workspace_id, m.realm_id
        FROM threads t
          JOIN missions m ON m.id = t.mission_id
          LEFT JOIN thread_reads r ON r.thread_id = t.id
        WHERE ${isFailedOf(sql)} AND ${openQuestsErrandOf(sql)}
        GROUP BY t.id
    )
    SELECT items.id, items.kind, items.title, items.at, items.count, items.isUnread, items.messageId, items.missionId,
      items.threadId, items.outpostId, CASE
      WHEN items.kind = 'OutpostOpened' THEN 'Outpost'
      WHEN items.threadId IS NULL OR items.threadId = m.top_thread_id THEN 'Quest'
      ELSE 'Errand' END AS source,
    CASE WHEN items.kind = 'Waiting' THEN
      (SELECT q.id FROM questions q WHERE q.thread_id = items.threadId AND q.outcome IS NULL
        ORDER BY q.asked_at DESC, q.id ASC LIMIT 1) ELSE NULL END AS questionId
    FROM items LEFT JOIN missions m ON m.id = items.missionId
    ${realmFilter}
    ORDER BY items.at DESC, items.id LIMIT 150`;
  return rows.map((row): ChronicleItem => ({ ...row, isUnread: row.isUnread === 1 }));
});

/** Records that the owner read the thread's conversation now (CHG-0569): nothing before this is unread in it again. */
export const markThreadRead = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const now = yield* Clock.currentTimeMillis;
  const [row] = yield* sql<{
    readAt: number;
  }>`SELECT read_at AS readAt FROM thread_reads WHERE thread_id = ${threadId}`;
  if (row !== undefined && row.readAt >= now) return unchanged(null);
  const previousReadAt = row?.readAt ?? 0;
  // Only broadcast a change when marking the thread read actually clears an unread Chronicle item, so opening an already-read quest does not force unrelated open panels to refetch.
  const [unread] = yield* sql<{ hasUnread: number }>`
    SELECT EXISTS (
      SELECT 1 FROM messages
        WHERE thread_id = ${threadId} AND sender_kind IN ('agent', 'thread') AND ${isUnreadAtOf(sql, "sent_at", previousReadAt)}
      UNION ALL
      SELECT 1 FROM questions
        WHERE thread_id = ${threadId} AND outcome IS NULL AND ${isUnreadAtOf(sql, "asked_at", previousReadAt)}
      UNION ALL
      SELECT 1 FROM threads t JOIN missions m ON m.id = t.mission_id
        WHERE t.id = ${threadId} AND ${isFailedOf(sql)}
          AND ${isUnreadAtOf(sql, lastThreadActivityAtOf(), previousReadAt)}
    ) AS hasUnread`;
  if (row === undefined) yield* sql`INSERT INTO thread_reads (thread_id, read_at) VALUES (${threadId}, ${now})`;
  else yield* sql`UPDATE thread_reads SET read_at = ${now} WHERE thread_id = ${threadId}`;
  // Marking a channel read also advances each quest top thread's read mark to the reply its answer shows (ADR 0033).
  const answeredQuests = yield* sql<{ maxReplySentAt: number; questTopThreadId: string }>`
    SELECT qm.top_thread_id AS questTopThreadId, MAX(rep.sent_at) AS maxReplySentAt
    FROM quest_answers qa
    JOIN messages am ON am.id = qa.message_id
    JOIN missions qm ON qm.id = qa.mission_id
    JOIN messages rep ON rep.id = qa.reply_message_id
    WHERE am.thread_id = ${threadId}
    GROUP BY qm.top_thread_id`;
  let hasAdvancedQuestRead = false;
  for (const quest of answeredQuests) {
    const [existing] = yield* sql<{ readAt: number }>`
      SELECT read_at AS readAt FROM thread_reads WHERE thread_id = ${quest.questTopThreadId}`;
    if (existing === undefined) {
      yield* sql`INSERT INTO thread_reads (thread_id, read_at) VALUES (${quest.questTopThreadId}, ${quest.maxReplySentAt})`;
      hasAdvancedQuestRead = true;
    } else if (existing.readAt < quest.maxReplySentAt) {
      yield* sql`UPDATE thread_reads SET read_at = ${quest.maxReplySentAt} WHERE thread_id = ${quest.questTopThreadId}`;
      hasAdvancedQuestRead = true;
    }
  }
  return unread?.hasUnread === 1 || hasAdvancedQuestRead ? changed(null) : unchanged(null);
});
