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
import { canStillAskOf, isInChannelOf } from "./ownerWaiting.ts";
import { isNotBeingDeletedOf } from "./questVisibility.ts";
import { readSuggestion } from "./suggestionStore.ts";
import { isFailedOf } from "./threadStatus.ts";

// Reads questions, suggestions, budget stops, chatter holds, and failures of quests and errands belonging to one
// Outpost or Borderlands channel. Nothing is stored for the channel (ADR 0033, Batch 3a).

const maxChannelQuestions = 100;

/** Where a request was raised, as every query here returns it. */
type PlaceRow = {
  readonly errandTitle: string | null;
  readonly missionId: string;
  readonly questTitle: string;
  readonly threadId: string;
};

/** The columns of a `PlaceRow` for a request of thread `thread`, whose quest is `m`. */
const placeColumnsOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(`m.id AS missionId, m.title AS questTitle, ${thread}.id AS threadId,
      CASE WHEN ${thread}.id = m.top_thread_id THEN NULL ELSE ${thread}.title END AS errandTitle`);

/** The quest `m` of thread `thread`, with its top thread `top` and its Outpost `w`. */
const questJoinsOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(`JOIN missions m ON m.id = ${thread}.mission_id
      JOIN threads top ON top.id = m.top_thread_id
      LEFT JOIN workspaces w ON w.id = top.workspace_id`);

const placeOf = ({ errandTitle, missionId, questTitle, threadId }: PlaceRow) => ({
  errandTitle,
  missionId: MissionId.make(missionId),
  questTitle,
  threadId: ThreadId.make(threadId),
});

const readChannelQuestions = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<PlaceRow & { askedAt: number; questionId: string }>`
    WITH scoped AS (
      SELECT q.id AS questionId, q.asked_at AS askedAt, q.rowid AS qRowid, (q.outcome IS NULL) AS isPending,
        ${placeColumnsOf(sql)}
      FROM questions q
        JOIN threads t ON t.id = q.thread_id
        ${questJoinsOf(sql)}
      WHERE ${isInChannelOf(sql, realmId, outpostId)}
        AND ${isNotBeingDeletedOf(sql, "t")}
        AND (q.outcome IS NULL OR q.outcome NOT IN ('AllowedByPermission', 'AllowedByMessage', 'AllowedAutomatically'))
      UNION ALL
      SELECT q.id AS questionId, q.asked_at AS askedAt, q.rowid AS qRowid, (q.outcome IS NULL) AS isPending,
        ${placeColumnsOf(sql, "pt")}
      FROM questions q
        JOIN companion_threads ct ON ct.thread_id = q.thread_id
        JOIN threads pt ON pt.id = ct.parent_thread_id
        ${questJoinsOf(sql, "pt")}
      WHERE ${isInChannelOf(sql, realmId, outpostId)}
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
      ...placeOf(row),
      question,
    });
  }
  return items;
});

const readChannelSuggestions = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<PlaceRow & { askedAt: number; suggestionId: string }>`
    SELECT s.id AS suggestionId, s.asked_at AS askedAt,
      ${placeColumnsOf(sql)}
    FROM suggestions s
      JOIN threads t ON t.id = s.thread_id
      ${questJoinsOf(sql)}
    WHERE s.outcome IS NULL
      AND ${canStillAskOf(sql)}
      AND ${isInChannelOf(sql, realmId, outpostId)}`;

  const items: Array<ChannelRequestItem> = [];
  for (const row of rows) {
    const suggestion = yield* readSuggestion(row.suggestionId);
    if (suggestion === null) continue;
    items.push({
      _tag: "Suggestion",
      at: row.askedAt,
      ...placeOf(row),
      suggestion,
    });
  }
  return items;
});

const readChannelBudgetStops = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<PlaceRow & { reachedAt: number; stopId: string }>`
    SELECT bs.id AS stopId, bs.reached_at AS reachedAt,
      ${placeColumnsOf(sql)}
    FROM budget_stops bs
      JOIN threads t ON t.id = bs.thread_id
      ${questJoinsOf(sql)}
    WHERE bs.resolution IS NULL
      AND ${canStillAskOf(sql)}
      AND ${isInChannelOf(sql, realmId, outpostId)}`;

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
      ...placeOf(row),
      budgetStop,
    });
  }
  return items;
});

const readChannelChatterHolds = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<
    PlaceRow & {
      at: number;
      count: number;
      firstId: string;
      firstTitle: string;
      id: string;
      secondId: string;
      secondTitle: string;
    }
  >`
    SELECT c.pause_id AS id, c.first_id AS firstId, f.title AS firstTitle,
      c.second_id AS secondId, s.title AS secondTitle, c.count,
      ${sql.literal(lastThreadActivityAtOf("f", "m"))} AS at,
      ${placeColumnsOf(sql, "f")}
    FROM chatter c
      JOIN threads f ON f.id = c.first_id
      JOIN threads s ON s.id = c.second_id
      ${questJoinsOf(sql, "f")}
    WHERE c.pause_id IS NOT NULL
      AND ${canStillAskOf(sql, "f")}
      AND ${isInChannelOf(sql, realmId, outpostId)}`;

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
      ...placeOf(row),
    }),
  );
});

const readChannelFailures = Effect.fnUntraced(function* (realmId: RealmId, outpostId: WorkspaceId | null) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<PlaceRow & { at: number; failure: string | null }>`
    SELECT t.failure,
      ${sql.literal(lastThreadActivityAtOf("t", "m"))} AS at,
      ${placeColumnsOf(sql)}
    FROM threads t
      ${questJoinsOf(sql)}
    WHERE ${isFailedOf(sql)}
      AND ${canStillAskOf(sql)}
      AND ${isInChannelOf(sql, realmId, outpostId)}`;

  return rows.map(
    (row): ChannelRequestItem => ({
      _tag: "Failure",
      at: row.at,
      ...placeOf(row),
      failure: row.failure,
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
