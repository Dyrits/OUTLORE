import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { isNotBeingDeletedOf } from "./questVisibility.ts";
import { isAtWorkOf } from "./threadStatus.ts";

// How a Ritual is read with where its run stands (rituals): a leaf that the Rituals' stored side and the fallback chain
// both read.

/** A Ritual as the database holds it, with where its current run errand stands. */
export type RitualRow = {
  readonly authority: string;
  readonly createdAt: number;
  readonly fallbackStep: number;
  readonly fallbacks: string;
  readonly id: string;
  readonly instruction: string;
  readonly isOn: number;
  readonly isOutpostArchived: number;
  /** Whether a run errand beneath the Ritual is still at work, so no other run may start. */
  readonly isRunUnderway: number;
  readonly lastRunAt: number | null;
  readonly lastRunState: string | null;
  readonly missionId: string;
  readonly nextRunAt: number | null;
  readonly originMissionId: string | null;
  readonly primaryCompanion: string;
  /** The state of the latest run errand, when one ran; how an unfinished run is read back. */
  readonly runThreadState: string | null;
  readonly schedule: string;
  readonly threadId: string;
  readonly title: string;
};

/**
 * The Rituals matching a condition: a Ritual's own identifiers, the mission that holds it, and where its current
 * run errand stands. The `runThreadId` condition matches the Ritual whose run errand the thread is.
 */
export const readRows = Effect.fnUntraced(function* (
  condition:
    | "all"
    | { readonly id: string }
    | { readonly missionId: string }
    | { readonly realmId: string }
    | { readonly runThreadId: string },
) {
  const sql = yield* SqlClient.SqlClient;
  const where =
    condition === "all"
      ? sql`1 = 1`
      : "id" in condition
        ? sql`r.id = ${condition.id}`
        : "missionId" in condition
          ? sql`r.mission_id = ${condition.missionId}`
          : "realmId" in condition
            ? sql`m.realm_id = ${condition.realmId}`
            : sql`r.mission_id = (SELECT mission_id FROM threads WHERE id = ${condition.runThreadId})
              AND m.top_thread_id = (SELECT parent_id FROM threads WHERE id = ${condition.runThreadId})`;
  return yield* sql<RitualRow>`
      SELECT r.id, r.mission_id AS missionId, m.top_thread_id AS threadId, m.title,
        r.authority, r.instruction, r.schedule, r.primary_companion AS primaryCompanion, r.fallbacks, r.is_on AS isOn,
        EXISTS (SELECT 1 FROM workspaces w WHERE w.id = t.workspace_id AND w.archived_at IS NOT NULL) AS isOutpostArchived,
        r.next_run_at AS nextRunAt, r.last_run_at AS lastRunAt, r.last_run_state AS lastRunState,
        r.fallback_step AS fallbackStep, r.created_at AS createdAt, r.origin_mission_id AS originMissionId,
        EXISTS (SELECT 1 FROM threads e WHERE e.parent_id = m.top_thread_id AND ${isNotBeingDeletedOf(sql, "e")}
          AND ${isAtWorkOf(sql, "e")}) AS isRunUnderway,
        (SELECT e.state FROM threads e WHERE e.parent_id = m.top_thread_id AND ${isNotBeingDeletedOf(sql, "e")}
          AND e.is_aside = 0 ORDER BY e.rowid DESC LIMIT 1) AS runThreadState
      FROM rituals r JOIN missions m ON m.id = r.mission_id JOIN threads t ON t.id = m.top_thread_id
      WHERE ${where}`;
});
