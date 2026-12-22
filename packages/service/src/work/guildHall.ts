import type { GuildHallRecap, MissionId } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { unchanged } from "../command/index.ts";
import { consumptionColumns, dayMillis } from "../core/index.ts";
import { isVisibleQuestOf, questsFrom } from "../quests/index.ts";
import { type ConsumptionRow, consumptionOf } from "./consumption.ts";

// The Guild Hall hub's recap (quest coordination, Guild Hall as a hub): what happened since the owner's last visit.
// Recent activity and what waits for the owner come from the quest list the app already reads.

/** The settings-table key holding when the owner last visited the Guild Hall, in milliseconds. */
const visitKey = "guildHallVisitedAt";

/** What an empty period used: the read never returns no row, but the type does not say so. */
const noConsumption: ConsumptionRow = {
  cacheCreation: 0,
  cacheRead: 0,
  earlierTurns: 0,
  estimated: 0,
  input: 0,
  output: 0,
  reported: 0,
  turns: 0,
  unpricedTurns: 0,
};

/** How many finished quests the recap names; it counts them all. */
const maxFinishedListed = 5;

/** When the owner last visited the Guild Hall, or null before the first visit. */
const readLastVisit = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ value: string }>`SELECT value FROM settings WHERE key = ${visitKey}`;
  const at = row === undefined ? Number.NaN : Number(row.value);
  return Number.isFinite(at) ? at : null;
});

/**
 * The recap from `since`, or from the last visit when null, and from 24 hours ago at the first visit. The screen sends
 * the start back on later reads, so the period stays fixed while the owner is at the Guild Hall.
 */
export const readGuildHallRecap = Effect.fnUntraced(function* (given: number | null) {
  const sql = yield* SqlClient.SqlClient;
  const now = yield* Clock.currentTimeMillis;
  const lastVisit = given === null ? yield* readLastVisit : null;
  const since = given ?? lastVisit ?? now - dayMillis;
  // The Guild Hall's own quest and the Rituals' quests are no finished quests: a Ritual's quest never ends.
  const finished = yield* sql<{ missionId: MissionId; title: string }>`
      SELECT m.id AS missionId, m.title FROM ${questsFrom(sql)}
      WHERE ${isVisibleQuestOf(sql, ["done"])} AND m.done_at >= ${since} ORDER BY m.done_at DESC`;
  const [counted] = yield* sql<ConsumptionRow>`
      SELECT ${sql.literal(consumptionColumns)} FROM usage u WHERE u.ended_at >= ${since}`;
  // Each run leaves its trigger line in its Ritual's conversation ("Ritual · …", see `beginRun`); the errand the run
  // opens carries the same trigger, so only the conversation counts the runs (CHG-0616).
  const [runs] = yield* sql<{ count: number }>`
      SELECT COUNT(*) AS count FROM messages m
      JOIN ritual_run_messages r ON r.message_id = m.id
      JOIN rituals ri ON ri.id = r.ritual_id
      JOIN missions mi ON mi.id = ri.mission_id
      WHERE m.sent_at >= ${since} AND m.thread_id = mi.top_thread_id AND instr(m.text, 'Ritual · ') = 1`;
  return {
    consumption: consumptionOf(counted ?? noConsumption),
    finished: finished.slice(0, maxFinishedListed),
    finishedCount: finished.length,
    isFirstVisit: given === null ? lastVisit === null : false,
    ritualRuns: runs?.count ?? 0,
    since,
  } satisfies GuildHallRecap;
});

/** Records that the owner is at the Guild Hall now. Nothing the owner sees changes. */
export const visitGuildHall = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const now = yield* Clock.currentTimeMillis;
  yield* sql`INSERT INTO settings (key, value) VALUES (${visitKey}, ${String(now)})
    ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
  return unchanged(null);
});
