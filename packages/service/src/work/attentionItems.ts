import {
  type InboxRow,
  type InboxView,
  MessageId,
  MissionId,
  QuestionId,
  type RealmId,
  SuggestionId,
  ThreadId,
  WorkspaceId,
} from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { isUnreadAtOf, lastThreadActivityAtOf } from "./chronicle.ts";
import { isErrandShownOf, isQuestKindOf, isQuestStandingOf } from "./questVisibility.ts";

// One definition of what needs the owner in a Realm (realm-workspaces, Batch 2): Inbox rows and the non-Unread count
// used for Crest dots (task 53).

type RawInboxRow = {
  readonly at: number;
  readonly count: number;
  readonly kind: InboxRow["kind"];
  readonly messageId: string | null;
  readonly missionId: string;
  readonly outpostId: string | null;
  readonly questionId: string | null;
  readonly suggestionId: string | null;
  readonly targetKind: InboxRow["targetKind"];
  readonly threadId: string;
  readonly title: string;
};

/**
 * Threads in one Realm that can raise an Inbox item: open quests (Rituals and their runs included), their errands,
 * and the Realm's own active Outpost and Borderlands channels. Excludes ended or deleted quests, archived Outposts,
 * Companion quests, and the host's global Chronicler.
 */
const inboxScopeOf = (sql: SqlClient.SqlClient, realmId: RealmId) =>
  sql`m.realm_id = ${realmId}
    AND ${isQuestStandingOf(sql, ["open"])}
    AND ${isErrandShownOf(sql)}
    AND (w.id IS NULL OR w.archived_at IS NULL)
    AND (${isQuestKindOf(sql, "owner")} OR (${isQuestKindOf(sql, "chronicler")} AND m.chronicler_channel IS NOT NULL))`;

/** What kind of conversation an Inbox row opens: its channel, quest, or errand. */
const inboxTargetKindOf = (sql: SqlClient.SqlClient) =>
  sql`CASE
    WHEN ${isQuestKindOf(sql, "chronicler")} AND t.id = m.top_thread_id THEN 'Channel'
    WHEN t.id = m.top_thread_id THEN 'Quest'
    ELSE 'Errand'
  END`;

/** The display title for an Inbox row: the Outpost or Borderlands name for a channel, else quest or errand title. */
const inboxTitleOf = (sql: SqlClient.SqlClient) =>
  sql`CASE
    WHEN ${isQuestKindOf(sql, "chronicler")} AND t.id = m.top_thread_id THEN COALESCE(w.name, 'Borderlands')
    WHEN t.id = m.top_thread_id THEN m.title
    ELSE t.title
  END`;

/** Reads every item waiting on the owner in one Realm, newest first. */
export const readInbox = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<RawInboxRow>`
    WITH items AS (
      SELECT 'Question' AS kind, q.asked_at AS at, ${inboxTitleOf(sql)} AS title,
        ${inboxTargetKindOf(sql)} AS targetKind,
        t.workspace_id AS outpostId, m.id AS missionId, t.id AS threadId,
        q.id AS questionId, NULL AS suggestionId, NULL AS messageId, 1 AS count
      FROM questions q
        JOIN threads t ON t.id = q.thread_id
        JOIN missions m ON m.id = t.mission_id
        LEFT JOIN workspaces w ON w.id = t.workspace_id
      WHERE q.outcome IS NULL AND ${inboxScopeOf(sql, realmId)}
      UNION ALL
      SELECT 'Suggestion', s.asked_at, ${inboxTitleOf(sql)}, ${inboxTargetKindOf(sql)},
        t.workspace_id, m.id, t.id, NULL, s.id, NULL, 1
      FROM suggestions s
        JOIN threads t ON t.id = s.thread_id
        JOIN missions m ON m.id = t.mission_id
        LEFT JOIN workspaces w ON w.id = t.workspace_id
      WHERE s.outcome IS NULL AND ${inboxScopeOf(sql, realmId)}
      UNION ALL
      SELECT CASE t.blocker
          WHEN 'Budget' THEN 'BudgetHold'
          WHEN 'Chatter' THEN 'ChatterHold'
          ELSE 'MissingFolder'
        END,
        ${sql.literal(lastThreadActivityAtOf())}, ${inboxTitleOf(sql)}, ${inboxTargetKindOf(sql)},
        t.workspace_id, m.id, t.id, NULL, NULL, NULL, 1
      FROM threads t
        JOIN missions m ON m.id = t.mission_id
        LEFT JOIN workspaces w ON w.id = t.workspace_id
      WHERE t.state = 'Attention' AND t.blocker IN ('Budget', 'Chatter', 'MissingWorkspace')
        AND ${inboxScopeOf(sql, realmId)}
      UNION ALL
      SELECT 'Failure', ${sql.literal(lastThreadActivityAtOf())}, ${inboxTitleOf(sql)}, ${inboxTargetKindOf(sql)},
        t.workspace_id, m.id, t.id, NULL, NULL, NULL, 1
      FROM threads t
        JOIN missions m ON m.id = t.mission_id
        LEFT JOIN workspaces w ON w.id = t.workspace_id
      WHERE t.state = 'Failed' AND ${inboxScopeOf(sql, realmId)}
      UNION ALL
      SELECT 'Unread', MAX(ms.sent_at), ${inboxTitleOf(sql)}, ${inboxTargetKindOf(sql)},
        t.workspace_id, m.id, t.id, NULL, NULL,
        (SELECT newest.id FROM messages newest
         WHERE newest.thread_id = t.id AND newest.sender_kind IN ('agent', 'thread')
           AND ${isUnreadAtOf(sql, "newest.sent_at", "r.read_at")}
         ORDER BY newest.sent_at DESC, newest.sequence DESC LIMIT 1),
        COUNT(*)
      FROM threads t
        JOIN missions m ON m.id = t.mission_id
        LEFT JOIN workspaces w ON w.id = t.workspace_id
        LEFT JOIN thread_reads r ON r.thread_id = t.id
        JOIN messages ms ON ms.thread_id = t.id AND ms.sender_kind IN ('agent', 'thread')
          AND ${isUnreadAtOf(sql, "ms.sent_at", "r.read_at")}
      WHERE ${inboxScopeOf(sql, realmId)}
      GROUP BY t.id
    )
    SELECT kind, at, title, targetKind, outpostId, missionId, threadId, questionId, suggestionId, messageId, count
    FROM items
    ORDER BY at DESC, threadId ASC, kind ASC, COALESCE(questionId, '') ASC, COALESCE(suggestionId, '') ASC`;
  return {
    rows: rows.map(
      (row): InboxRow => ({
        at: row.at,
        count: row.count,
        kind: row.kind,
        messageId: row.messageId === null ? null : MessageId.make(row.messageId),
        missionId: MissionId.make(row.missionId),
        outpostId: row.outpostId === null ? null : WorkspaceId.make(row.outpostId),
        questionId: row.questionId === null ? null : QuestionId.make(row.questionId),
        suggestionId: row.suggestionId === null ? null : SuggestionId.make(row.suggestionId),
        targetKind: row.targetKind,
        threadId: ThreadId.make(row.threadId),
        title: row.title,
      }),
    ),
  } satisfies InboxView;
});

/** Counts how many items in one Realm need the owner right now, excluding Unread messages (used by Crest dots in task 53). */
export const readNeedsOwnerCount = Effect.fnUntraced(function* (realmId: RealmId) {
  const { rows } = yield* readInbox(realmId);
  return rows.filter((row) => row.kind !== "Unread").length;
});
