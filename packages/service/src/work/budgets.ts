import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { newId } from "../core/index.ts";
import { readChroniclerPlace } from "../quests/index.ts";
import {
  type BudgetScope,
  isScopeReached,
  reachedScopesOf,
  reachedTextOfScope,
  scopeOfStop,
  stopWhere,
  threadsWhere,
} from "./budgetScopes.ts";
import { haltThreads, holdQuestionHolder, holdThread, isHeldForOf, isRunningOf, releaseThread } from "./lifecycle.ts";
import { readAccountLabel, readThreadAccount } from "./providerAccount.ts";
import { giveBackTurnLoad } from "./turnLoad.ts";

// Stopping and releasing work at budget limits, and the owner's budget changes (budget-control, Reaching a limit).
// A scope is a mission's budget, a provider account's, or the global one (budgetScopes.ts); what the owner reads
// lives in budgetViews.ts.

/** Records a budget line in the mission's top thread. Callers run it in a transaction. */
export const insertEvent = Effect.fnUntraced(function* (missionId: string, text: string) {
  const sql = yield* SqlClient.SqlClient;
  const now = yield* Clock.currentTimeMillis;
  const id = yield* newId;
  yield* sql`INSERT INTO budget_events (id, mission_id, text, at) VALUES (${id}, ${missionId}, ${text}, ${now})`;
});

/** Records a line about the global budget in the Guildmaster's quest, where the owner reads it; nothing is recorded before the Guildmaster exists. */
export const insertGlobalEvent = Effect.fnUntraced(function* (text: string) {
  const guildmaster = yield* readChroniclerPlace(null);
  if (guildmaster !== null) yield* insertEvent(guildmaster.missionId, text);
});

/** The scope's open stop's holder, opening the stop with `holderId` when none is open; whether it was opened now. */
const ensureStop = Effect.fnUntraced(function* (scope: BudgetScope, holderId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [open] = yield* sql<{ threadId: string }>`
      SELECT thread_id AS threadId FROM budget_stops
      WHERE resolution IS NULL AND ${stopWhere(sql, scope)}`;
  if (open !== undefined) return { holder: open.threadId, isNew: false };
  const now = yield* Clock.currentTimeMillis;
  const id = yield* newId;
  yield* sql`INSERT INTO budget_stops (id, mission_id, account_key, thread_id, reached_at)
      VALUES (${id}, ${scope._tag === "Mission" ? scope.id : null},
        ${scope._tag === "Account" ? `${scope.harness}:${scope.accountId ?? ""}` : null}, ${holderId}, ${now})`;
  if (scope._tag === "Mission") {
    yield* insertEvent(scope.id, `Stopped at the budget limit: ${yield* reachedTextOfScope(scope)}`);
  } else if (scope._tag === "Global") {
    yield* insertGlobalEvent(`Stopped at the global budget limit: ${yield* reachedTextOfScope(scope)}`);
  }
  return { holder: holderId, isNew: true };
});

/** A line in each quest that has a thread the account's budget stopped, naming the account and what was reached. */
const recordAccountStop = Effect.fnUntraced(function* (
  scope: BudgetScope & { _tag: "Account" },
  threadIds: ReadonlyArray<string>,
) {
  const sql = yield* SqlClient.SqlClient;
  if (threadIds.length === 0) return;
  const missions = yield* sql<{ missionId: string }>`
      SELECT DISTINCT mission_id AS missionId FROM threads WHERE id IN ${sql.in(threadIds)}`;
  const text = `Account ${yield* readAccountLabel(scope)} reached its budget: ${yield* reachedTextOfScope(scope)}`;
  for (const { missionId } of missions) yield* insertEvent(missionId, text);
});

/** Threads at work, in a turn or waiting inside one on the owner, under a scope. */
const workingThreadsOf = Effect.fnUntraced(function* (scope: BudgetScope) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ id: string }>`
      SELECT id FROM threads
      WHERE ${isRunningOf(sql, "threads")}
        AND ${threadsWhere(sql, scope)}`;
  return rows.map((row) => row.id);
});

/** Holds threads in Attention for a budget; their interrupted messages run again once released. */
const holdThreads = Effect.fnUntraced(function* (ids: ReadonlyArray<string>) {
  const sql = yield* SqlClient.SqlClient;
  if (ids.length === 0) return;
  const running = yield* sql<{ id: string }>`
      SELECT id FROM turns WHERE thread_id IN ${sql.in(ids)} AND status = 'running'`;
  for (const { id } of running) yield* giveBackTurnLoad(id);
  yield* haltThreads(ids, "Attention", "Budget");
});

/**
 * Holds the scope's working threads and opens its question, held by `holderId` or the first of them.
 * Returns the threads at work, held or not, as the turns to cancel.
 */
export const stopScope = Effect.fnUntraced(function* (scope: BudgetScope, holderId: string | null) {
  const working = yield* workingThreadsOf(scope);
  const holder = holderId ?? working[0] ?? null;
  if (holder === null) return working;
  yield* holdThreads(working);
  const stop = yield* ensureStop(scope, holder);
  if (stop.isNew && scope._tag === "Account") yield* recordAccountStop(scope, [...new Set([holder, ...working])]);
  yield* holdQuestionHolder(stop.holder, "Budget");
  return working;
});

/**
 * Stops work under every reached budget over the mission and the account of the thread that spent: running threads
 * go to Attention and the scope's question opens, held by `holderId` unless one is open. Returns the threads whose
 * turns the command must cancel. Callers run it in a transaction.
 */
export const enforceBudgets = Effect.fnUntraced(function* (missionId: string, holderId: string | null) {
  const halted = new Set<string>();
  const account = holderId === null ? null : yield* readThreadAccount(holderId);
  for (const scope of yield* reachedScopesOf(missionId, account))
    for (const id of yield* stopScope(scope, holderId)) halted.add(id);
  return [...halted];
});

/** A thread about to start a turn under a reached budget waits in Attention instead. Callers run it in a transaction. */
export const holdIfReached = Effect.fnUntraced(function* (threadId: string, missionId: string) {
  const scopes = yield* reachedScopesOf(missionId, yield* readThreadAccount(threadId));
  if (scopes.length === 0) return false;
  for (const scope of scopes) yield* ensureStop(scope, threadId);
  yield* holdThread(threadId, "Budget");
  return true;
});

/**
 * Ends stops whose budget is no longer reached and releases the threads they held, which become Resting.
 * Returns the released threads, for the command that releases them to wake. Callers run it in a transaction.
 */
export const releaseBudgets = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const now = yield* Clock.currentTimeMillis;
  const stops = yield* sql<{ accountKey: string | null; id: string; missionId: string | null }>`
    SELECT id, mission_id AS missionId, account_key AS accountKey FROM budget_stops WHERE resolution IS NULL`;
  for (const stop of stops) {
    if (!(yield* isScopeReached(scopeOfStop(stop))))
      yield* sql`UPDATE budget_stops SET resolution = 'Raised', resolved_at = ${now} WHERE id = ${stop.id}`;
  }
  const held = yield* sql<{ id: string; missionId: string }>`
    SELECT id, mission_id AS missionId FROM threads WHERE ${isHeldForOf(sql, "Budget", "threads")}`;
  const released: Array<string> = [];
  for (const thread of held) {
    const reached = yield* reachedScopesOf(thread.missionId, yield* readThreadAccount(thread.id));
    if (reached.length > 0) {
      // Still held by another budget: make sure its question is open.
      for (const scope of reached) yield* ensureStop(scope, thread.id);
      continue;
    }
    yield* releaseThread(thread.id);
    released.push(thread.id);
  }
  return released;
});
