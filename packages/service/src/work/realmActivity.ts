import type { RealmActivity, RealmActivityRow, RealmId, ThreadState } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient, type Statement } from "effect/sql";
import { lastThreadActivityAtOf } from "./chronicle.ts";
import { isErrandShownOf, isQuestKindOf, isQuestStandingOf } from "./questVisibility.ts";

/** One row as SQLite returns it, with its numbers for what the contract reads as a boolean. */
type ActivityRow = Omit<RealmActivityRow, "isErrand"> & { readonly isErrand: number };

/** What tells the Needs you rows from the Running ones: the state, how long the thread has been in it, and the order. */
type ActivityShape = {
  readonly order: Statement.Fragment;
  readonly since: Statement.Fragment;
  readonly state: ThreadState;
};

// For a quest's top thread this counts every errand of the quest; for an errand it counts the threads beneath it, none while errands are opened only beneath the quest (thread-tree), so an errand's row never shows its quest's count.
const shownErrandCountOf = (sql: SqlClient.SqlClient) =>
  sql`(SELECT COUNT(*) FROM threads e
    WHERE e.mission_id = m.id AND e.id != m.top_thread_id AND ${isErrandShownOf(sql, "e")}
      AND (t.id = m.top_thread_id OR e.parent_id = t.id))`;

const readActivityRows = Effect.fnUntraced(function* (realmId: RealmId, shape: ActivityShape) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<ActivityRow>`
    SELECT
      m.id AS missionId,
      t.id AS threadId,
      CASE WHEN t.id = m.top_thread_id THEN m.title ELSE t.title END AS title,
      t.state AS state,
      (t.id != m.top_thread_id) AS isErrand,
      ${shownErrandCountOf(sql)} AS errandCount,
      t.workspace_id AS outpostId,
      w.name AS outpostName,
      ${shape.since} AS since
    FROM threads t
    JOIN missions m ON m.id = t.mission_id
    LEFT JOIN workspaces w ON w.id = t.workspace_id
    WHERE m.realm_id = ${realmId}
      AND ${isQuestKindOf(sql, "owner")}
      AND ${isQuestStandingOf(sql, ["open"])}
      AND ${isErrandShownOf(sql)}
      AND t.state = ${shape.state}
    ORDER BY ${shape.order}`;
  return rows.map((row): RealmActivityRow => ({ ...row, isErrand: row.isErrand === 1 }));
});

/** Reads the sidebar's Needs you and Running rows for one Realm (realm-workspaces, Acceptance #6). */
export const readRealmActivity = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  // Needs you lists every thread in Attention, whether it holds a question, an approval or a hold: the owner decided against narrowing it to open questions.
  // A row is an open quest's or an errand the owner can open, never one of a quest done, archived or being deleted, nor of Chronicler's or a Companion's.
  // The longest wait comes first, and a wait counts from the thread's oldest open question, else its last message, else its quest's last activity.
  const needsYou = yield* readActivityRows(realmId, {
    order: sql`since ASC, t.id ASC`,
    since: sql`COALESCE(
      (SELECT MIN(q.asked_at) FROM questions q WHERE q.thread_id = t.id AND q.outcome IS NULL),
      ${sql.literal(lastThreadActivityAtOf())})`,
    state: "Attention",
  });
  // Running lists every Underway thread, the latest start first, counted from its running turn, else its quest's last activity.
  const running = yield* readActivityRows(realmId, {
    order: sql`since DESC, t.id ASC`,
    since: sql`COALESCE(
      (SELECT u.started_at FROM turns u WHERE u.thread_id = t.id AND u.status = 'running'
        ORDER BY u.started_at DESC, u.rowid DESC LIMIT 1),
      m.last_activity_at)`,
    state: "Underway",
  });
  return { needsYou, running } satisfies RealmActivity;
});
