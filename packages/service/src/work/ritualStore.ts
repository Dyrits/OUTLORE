import {
  MissionId,
  type RealmId,
  type Ritual,
  type RitualCompanion,
  RitualCompanion as RitualCompanionSchema,
  RitualId,
  type RitualSchedule,
  type RitualScope,
  RitualScope as RitualScopeSchema,
  ThreadId,
} from "@outlore/contracts";
import { Clock, Effect, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { changed } from "../command/index.ts";
import { invalid, newId, nextRunAfter, notFound } from "../core/index.ts";
import { isNotBeingDeletedOf } from "../quests/index.ts";
import { deleteThread, previewDeletion } from "./deleting.ts";
import { insertQuest } from "./missions.ts";
import { type RitualRow, readRows } from "./ritualRows.ts";
import { runStateOf, scheduleOf } from "./ritualSchedule.ts";

// The Rituals' stored side (rituals): creating, updating, and deleting a Ritual. Reading one with where its run stands
// is in ritualRows.ts; starting its runs and the scheduler are in rituals.ts.

/** Decodes a stored Companion. */
export const decodeCompanion = Schema.decodeUnknownSync(RitualCompanionSchema);
/** Decodes a stored fallback list. */
export const decodeFallbacks = Schema.decodeUnknownSync(Schema.Array(RitualCompanionSchema));
const decodeScope = Schema.decodeUnknownSync(RitualScopeSchema);

const ritualOf = (row: RitualRow): Ritual => ({
  fallbacks: decodeFallbacks(JSON.parse(row.fallbacks)),
  id: RitualId.make(row.id),
  instruction: row.instruction,
  isOn: row.isOn === 1,
  isOutpostArchived: row.isOutpostArchived === 1,
  lastRunAt: row.lastRunAt,
  lastRunState: runStateOf(row.lastRunState, row.runThreadState ?? "Resting"),
  missionId: MissionId.make(row.missionId),
  nextRunAt: row.nextRunAt,
  originMissionId: row.originMissionId === null ? null : MissionId.make(row.originMissionId),
  primary: decodeCompanion(JSON.parse(row.primaryCompanion)),
  schedule: scheduleOf(row.schedule),
  // Stored as `authority` (migration 0044): the owner's reviewed scope, empty by default.
  scope: decodeScope(JSON.parse(row.authority)),
  threadId: ThreadId.make(row.threadId),
  title: row.title,
});

/** The mission's Ritual, or null when the mission is not a Ritual's. */
export const readRitual = Effect.fnUntraced(function* (missionId: string) {
  const [row] = yield* readRows({ missionId });
  return row === undefined ? null : ritualOf(row);
});

/** Every Ritual, the latest first, or only those of one Realm's Outposts and Borderlands when a Realm is named. */
export const listRituals = Effect.fnUntraced(function* (realmId: RealmId | null) {
  const rows = yield* readRows(realmId === null ? "all" : { realmId });
  return rows.toSorted((current, next) => next.createdAt - current.createdAt).map(ritualOf);
});

/** What a Ritual's mission and its conversation thread are named. */
const renameMission = Effect.fnUntraced(function* (missionId: string, threadId: string, title: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE missions SET title = ${title}, is_title_by_user = 1 WHERE id = ${missionId}`;
  yield* sql`UPDATE threads SET title = ${title} WHERE id = ${threadId}`;
});

/** The outpost and folder a Ritual made from a quest works in, and the Realm it is in: the quest's own, wherever the quest is. */
const originOf = Effect.fnUntraced(function* (originMissionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [origin] = yield* sql<{ outpostId: string | null; realmId: RealmId }>`
      SELECT t.workspace_id AS outpostId, m.realm_id AS realmId FROM missions m JOIN threads t ON t.id = m.top_thread_id
      WHERE m.id = ${originMissionId} AND ${isNotBeingDeletedOf(sql)}`;
  if (origin === undefined) return yield* notFound("No such quest.");
  return origin;
});

/**
 * Creates a Ritual and the mission that holds it. Nothing runs yet, nothing of the origin quest's comes along
 * beyond its outpost, and nothing is written in the Ritual's conversation until its first run leaves its trigger.
 */
export const createRitual = Effect.fnUntraced(function* (input: {
  /** The owner's reviewed scope, already validated (ritualScope.ts); empty when left out. */
  readonly scope?: RitualScope;
  readonly fallbacks: ReadonlyArray<RitualCompanion>;
  readonly instruction: string;
  /** The quest the Ritual is made from, when there is one; its outpost and folder to work in are then taken from it. */
  readonly originMissionId: string | null;
  readonly primary: RitualCompanion;
  readonly outpost: { name: string } | null;
  /** The outpost conversation that made the Ritual, when it has no origin quest. */
  readonly outpostId?: string | null;
  /** The Realm of a Ritual with no origin quest and no Outpost; null uses the default Realm. */
  readonly realmId?: RealmId | null;
  readonly schedule: RitualSchedule;
  readonly title: string;
  readonly workspacePath: string | null;
}) {
  const sql = yield* SqlClient.SqlClient;
  const origin = input.originMissionId === null ? null : yield* originOf(input.originMissionId);
  const quest = yield* insertQuest(
    {
      firstMessage: null,
      isTitleByOwner: true,
      // An origin quest names the outpost; folder and outpost names matter only when there is none.
      outpost: origin === null ? input.outpost : null,
      outpostId: origin === null ? (input.outpostId ?? null) : origin.outpostId,
      realmId: origin === null ? (input.realmId ?? null) : origin.realmId,
      shouldRememberChoices: false,
      // A Ritual runs on the Companion it was made with, never on a Realm's default.
      shouldUseRealmCompanion: false,
      title: input.title,
    },
    input.primary,
    origin === null ? input.workspacePath : null,
  );
  const now = yield* Clock.currentTimeMillis;
  const ritualId = yield* newId;
  yield* sql`INSERT INTO rituals (id, mission_id, instruction, schedule, primary_companion, fallbacks, is_on,
        next_run_at, created_at, authority, origin_mission_id)
      VALUES (${ritualId}, ${quest.missionId}, ${input.instruction}, ${JSON.stringify(input.schedule)},
        ${JSON.stringify(input.primary)}, ${JSON.stringify(input.fallbacks)}, 1, ${nextRunAfter(input.schedule, now)},
        ${now}, ${JSON.stringify(input.scope ?? [])}, ${input.originMissionId})`;
  // The wire result carries branded identifiers; the row layer above keeps plain strings.
  return changed({
    missionId: MissionId.make(quest.missionId),
    ritualId: RitualId.make(ritualId),
    threadId: ThreadId.make(quest.threadId),
  });
});

/** Replaces a Ritual's fields; the next run is worked out again only when the schedule or the switch changed. */
export const updateRitual = Effect.fnUntraced(function* (input: {
  /** The owner's reviewed scope, already validated, replacing the current one; kept when left out. */
  readonly scope?: RitualScope;
  readonly fallbacks: ReadonlyArray<RitualCompanion>;
  readonly instruction: string;
  readonly isOn: boolean;
  readonly primary: RitualCompanion;
  readonly ritualId: string;
  readonly schedule: RitualSchedule;
  readonly title: string;
}) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* readRows({ id: input.ritualId });
  if (row === undefined) return yield* notFound("No such Ritual.");
  if (input.isOn && row.isOutpostArchived === 1)
    return yield* invalid("Restore this Ritual's archived outpost before switching it on.");
  const now = yield* Clock.currentTimeMillis;
  const schedule = JSON.stringify(input.schedule);
  const isSameTiming = row.schedule === schedule && (row.isOn === 1) === input.isOn;
  const nextRunAt = input.isOn ? (isSameTiming ? row.nextRunAt : nextRunAfter(input.schedule, now)) : null;
  yield* sql`UPDATE rituals SET authority = ${input.scope === undefined ? row.authority : JSON.stringify(input.scope)}, instruction = ${input.instruction}, schedule = ${schedule},
      primary_companion = ${JSON.stringify(input.primary)}, fallbacks = ${JSON.stringify(input.fallbacks)},
      is_on = ${input.isOn ? 1 : 0}, next_run_at = ${nextRunAt} WHERE id = ${input.ritualId}`;
  yield* renameMission(row.missionId, row.threadId, input.title);
  return changed(null);
});

/**
 * Deletes the Ritual with everything it holds: its runs' errands, their reports, its conversation, journal, and
 * history, all permanently (CHG-0616). The service decides the whole tree in one step at this seam; the app's
 * single confirmation names what is lost.
 */
export const deleteRitual = Effect.fnUntraced(function* (ritualId: string) {
  const [row] = yield* readRows({ id: ritualId });
  if (row === undefined) return yield* notFound("No such Ritual.");
  const preview = yield* previewDeletion(row.threadId);
  return yield* deleteThread(row.threadId, preview.confirmation);
});
