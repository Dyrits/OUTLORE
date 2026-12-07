import {
  type ChannelRequestItem,
  type ChannelRequestsView,
  MissionId,
  type RealmId,
  ThreadId,
  type WorkspaceId,
} from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { readQuestion } from "../policy/index.ts";
import { readStopById } from "./budgetViews.ts";
import { lastThreadActivityAtOf } from "./chronicle.ts";
import { isErrandShownOf, isNotBeingDeletedOf, isQuestKindOf, isQuestStandingOf } from "./questVisibility.ts";
import { readSuggestion } from "./suggestionStore.ts";

// Reads questions, suggestions, budget stops, chatter holds, and failures of quests and errands belonging to one
// Outpost or Borderlands channel. Nothing is stored for the channel (ADR 0033, Batch 3a).

const maxChannelQuestions = 100;

/** SQL predicate matching owner quests belonging to one Realm and Outpost (or Borderlands when outpostId is null). */
const channelQuestScopeOf = (sql: SqlClient.SqlClient, realmId: RealmId, outpostId: WorkspaceId | null) =>
  sql`m.realm_id = ${realmId}
    AND ${isQuestKindOf(sql, "owner", "m")}
    AND ${isNotBeingDeletedOf(sql, "top")}
    AND (w.id IS NULL OR w.archived_at IS NULL)
    AND ${outpostId === null ? sql`top.workspace_id IS NULL` : sql`top.workspace_id = ${outpostId}`}`;

const readChannelQuestions = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{
    askedAt: number;
    errandTitle: string | null;
    missionId: string;
    questionId: string;
    questTitle: string;
    threadId: string;
  }>`
    WITH scoped AS (
      SELECT q.id AS questionId, q.asked_at AS askedAt, q.rowid AS qRowid, (q.outcome IS NULL) AS isPending,
        m.id AS missionId, m.title AS questTitle, t.id AS threadId,
        CASE WHEN t.id = m.top_thread_id THEN NULL ELSE t.title END AS errandTitle
      FROM questions q
        JOIN threads t ON t.id = q.thread_id
        JOIN missions m ON m.id = t.mission_id
        JOIN threads top ON top.id = m.top_thread_id
        LEFT JOIN workspaces w ON w.id = top.workspace_id
      WHERE ${channelQuestScopeOf(sql, realmId, outpostId)}
        AND ${isNotBeingDeletedOf(sql, "t")}
        AND (q.outcome IS NULL OR q.outcome NOT IN ('AllowedByPermission', 'AllowedByMessage', 'AllowedAutomatically'))
      UNION ALL
      SELECT q.id AS questionId, q.asked_at AS askedAt, q.rowid AS qRowid, (q.outcome IS NULL) AS isPending,
        m.id AS missionId, m.title AS questTitle, pt.id AS threadId,
        CASE WHEN pt.id = m.top_thread_id THEN NULL ELSE pt.title END AS errandTitle
      FROM questions q
        JOIN companion_threads ct ON ct.thread_id = q.thread_id
        JOIN threads pt ON pt.id = ct.parent_thread_id
        JOIN missions m ON m.id = pt.mission_id
        JOIN threads top ON top.id = m.top_thread_id
        LEFT JOIN workspaces w ON w.id = top.workspace_id
      WHERE ${channelQuestScopeOf(sql, realmId, outpostId)}
        AND ${isNotBeingDeletedOf(sql, "pt")}
        AND (q.outcome IS NULL OR q.outcome NOT IN ('AllowedByPermission', 'AllowedByMessage', 'AllowedAutomatically'))
    )
    -- Every pending question is kept; only the answered history is limited.
    SELECT questionId, askedAt, missionId, questTitle, threadId, errandTitle FROM scoped WHERE isPending = 1
    UNION ALL
    SELECT questionId, askedAt, missionId, questTitle, threadId, errandTitle FROM (
      SELECT questionId, askedAt, qRowid, missionId, questTitle, threadId, errandTitle FROM scoped WHERE isPending = 0
      ORDER BY askedAt DESC, qRowid DESC
      LIMIT ${maxChannelQuestions}
    )`;

  const items: Array<ChannelRequestItem> = [];
  for (const row of rows) {
    const question = yield* readQuestion(row.questionId);
    if (question === null) continue;
    items.push({
      _tag: "Question",
      at: row.askedAt,
      errandTitle: row.errandTitle,
      missionId: MissionId.make(row.missionId),
      question,
      questTitle: row.questTitle,
      threadId: ThreadId.make(row.threadId),
    });
  }
  return items;
});

const readChannelSuggestions = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{
    askedAt: number;
    errandTitle: string | null;
    missionId: string;
    questTitle: string;
    suggestionId: string;
    threadId: string;
  }>`
    SELECT s.id AS suggestionId, s.asked_at AS askedAt,
      m.id AS missionId, m.title AS questTitle, t.id AS threadId,
      CASE WHEN t.id = m.top_thread_id THEN NULL ELSE t.title END AS errandTitle
    FROM suggestions s
      JOIN threads t ON t.id = s.thread_id
      JOIN missions m ON m.id = t.mission_id
      JOIN threads top ON top.id = m.top_thread_id
      LEFT JOIN workspaces w ON w.id = top.workspace_id
    WHERE s.outcome IS NULL
      AND ${isQuestStandingOf(sql, ["open"], "m")}
      AND ${isErrandShownOf(sql, "t")}
      AND ${channelQuestScopeOf(sql, realmId, outpostId)}`;

  const items: Array<ChannelRequestItem> = [];
  for (const row of rows) {
    const suggestion = yield* readSuggestion(row.suggestionId);
    if (suggestion === null) continue;
    items.push({
      _tag: "Suggestion",
      at: row.askedAt,
      errandTitle: row.errandTitle,
      missionId: MissionId.make(row.missionId),
      questTitle: row.questTitle,
      suggestion,
      threadId: ThreadId.make(row.threadId),
    });
  }
  return items;
});

const readChannelBudgetStops = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{
    errandTitle: string | null;
    missionId: string;
    questTitle: string;
    reachedAt: number;
    stopId: string;
    threadId: string;
  }>`
    SELECT bs.id AS stopId, bs.reached_at AS reachedAt,
      m.id AS missionId, m.title AS questTitle, t.id AS threadId,
      CASE WHEN t.id = m.top_thread_id THEN NULL ELSE t.title END AS errandTitle
    FROM budget_stops bs
      JOIN threads t ON t.id = bs.thread_id
      JOIN missions m ON m.id = t.mission_id
      JOIN threads top ON top.id = m.top_thread_id
      LEFT JOIN workspaces w ON w.id = top.workspace_id
    WHERE bs.resolution IS NULL
      AND ${isQuestStandingOf(sql, ["open"], "m")}
      AND ${isErrandShownOf(sql, "t")}
      AND ${channelQuestScopeOf(sql, realmId, outpostId)}`;

  const items: Array<ChannelRequestItem> = [];
  const seenStopIds = new Set<string>();
  for (const row of rows) {
    if (seenStopIds.has(row.stopId)) continue;
    // Each row's own stop, so several stops held by one thread each draw a card.
    const budgetStop = yield* readStopById(row.stopId);
    if (budgetStop === null) continue;
    seenStopIds.add(budgetStop.id);
    items.push({
      _tag: "BudgetStop",
      at: row.reachedAt,
      budgetStop,
      errandTitle: row.errandTitle,
      missionId: MissionId.make(row.missionId),
      questTitle: row.questTitle,
      threadId: ThreadId.make(row.threadId),
    });
  }
  return items;
});

const readChannelChatterHolds = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{
    at: number;
    count: number;
    errandTitle: string | null;
    firstId: string;
    firstTitle: string;
    id: string;
    missionId: string;
    questTitle: string;
    secondId: string;
    secondTitle: string;
    threadId: string;
  }>`
    SELECT c.pause_id AS id, c.first_id AS firstId, f.title AS firstTitle,
      c.second_id AS secondId, s.title AS secondTitle, c.count,
      ${sql.literal(lastThreadActivityAtOf("f", "m"))} AS at,
      m.id AS missionId, m.title AS questTitle, f.id AS threadId,
      CASE WHEN f.id = m.top_thread_id THEN NULL ELSE f.title END AS errandTitle
    FROM chatter c
      JOIN threads f ON f.id = c.first_id
      JOIN threads s ON s.id = c.second_id
      JOIN missions m ON m.id = f.mission_id
      JOIN threads top ON top.id = m.top_thread_id
      LEFT JOIN workspaces w ON w.id = top.workspace_id
    WHERE c.pause_id IS NOT NULL
      AND ${isQuestStandingOf(sql, ["open"], "m")}
      AND ${isErrandShownOf(sql, "f")}
      AND ${channelQuestScopeOf(sql, realmId, outpostId)}`;

  return rows.map(
    (row): ChannelRequestItem => ({
      _tag: "ChatterHold",
      at: row.at,
      chatter: {
        count: row.count,
        firstId: ThreadId.make(row.firstId),
        firstTitle: row.firstTitle,
        id: row.id,
        secondId: ThreadId.make(row.secondId),
        secondTitle: row.secondTitle,
      },
      errandTitle: row.errandTitle,
      missionId: MissionId.make(row.missionId),
      questTitle: row.questTitle,
      threadId: ThreadId.make(row.threadId),
    }),
  );
});

const readChannelFailures = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{
    at: number;
    errandTitle: string | null;
    failure: string | null;
    missionId: string;
    questTitle: string;
    threadId: string;
  }>`
    SELECT t.id AS threadId, t.failure,
      ${sql.literal(lastThreadActivityAtOf("t", "m"))} AS at,
      m.id AS missionId, m.title AS questTitle,
      CASE WHEN t.id = m.top_thread_id THEN NULL ELSE t.title END AS errandTitle
    FROM threads t
      JOIN missions m ON m.id = t.mission_id
      JOIN threads top ON top.id = m.top_thread_id
      LEFT JOIN workspaces w ON w.id = top.workspace_id
    WHERE t.state = 'Failed'
      AND ${isQuestStandingOf(sql, ["open"], "m")}
      AND ${isErrandShownOf(sql, "t")}
      AND ${channelQuestScopeOf(sql, realmId, outpostId)}`;

  return rows.map(
    (row): ChannelRequestItem => ({
      _tag: "Failure",
      at: row.at,
      errandTitle: row.errandTitle,
      failure: row.failure,
      missionId: MissionId.make(row.missionId),
      questTitle: row.questTitle,
      threadId: ThreadId.make(row.threadId),
    }),
  );
});

/** Reads every request item that an Outpost or Borderlands channel must display, ordered oldest first. */
export const readChannelRequests = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const items: Array<ChannelRequestItem> = [
    ...(yield* readChannelQuestions(realmId, outpostId)),
    ...(yield* readChannelSuggestions(realmId, outpostId)),
    ...(yield* readChannelBudgetStops(realmId, outpostId)),
    ...(yield* readChannelChatterHolds(realmId, outpostId)),
    ...(yield* readChannelFailures(realmId, outpostId)),
  ];
  items.sort((current, next) => current.at - next.at || current.threadId.localeCompare(next.threadId));
  return { items } satisfies ChannelRequestsView;
});
