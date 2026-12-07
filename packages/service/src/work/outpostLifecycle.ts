import { createHash } from "node:crypto";
import type {
  MissionId,
  OutpostArchivePreview,
  OutpostArchiveQuest,
  RealmId,
  RestoreOutpost,
  RitualId,
  WorkspaceId,
} from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound, realFolderOf, ServiceFailure } from "../core/index.ts";
import { deleteLoreEntryByOwner } from "../lore/index.ts";
import { endMission, readWorkingIds } from "./ending.ts";
import { changed } from "./followUps.ts";
import { updateJournal } from "./journal.ts";
import { haltThreads } from "./lifecycle.ts";
import { requireOutpostRealmActive } from "./outpostAccess.ts";
import { validateOutpostName } from "./outpostNames.ts";
import { moveQuest } from "./questMoves.ts";
import { isVisibleQuestOf, questsFrom, standingOf } from "./questVisibility.ts";
import { renameOutpost } from "./workspaces.ts";

/** The complete outpost state covered by a confirmation, including lore identity rather than only a count. */
export const previewOutpostArchive = Effect.fn("previewOutpostArchive")(function* (workspaceId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [outpost] = yield* sql<{
    id: WorkspaceId;
    name: string;
    path: string | null;
    archivedAt: number | null;
    realmId: RealmId;
  }>`SELECT id, name, path, archived_at AS archivedAt, realm_id AS realmId FROM workspaces WHERE id = ${workspaceId}`;
  if (outpost === undefined) return yield* notFound("No such outpost.");
  // A Ritual's quest is one of the outpost's missions but not one of its quests: the archive switches the Ritual off.
  const missions = yield* sql<{ id: string; title: string; ending: string | null; isRitual: number }>`
    SELECT m.id, m.title, m.ending, EXISTS (SELECT 1 FROM rituals r WHERE r.mission_id = m.id) AS isRitual
    FROM missions m JOIN threads top ON top.id = m.top_thread_id
    WHERE top.workspace_id = ${workspaceId} AND ${isVisibleQuestOf(sql)} ORDER BY m.id`;
  const rituals = yield* sql<{ id: RitualId; title: string; isOn: number }>`SELECT r.id, m.title, r.is_on AS isOn
    FROM rituals r JOIN missions m ON m.id = r.mission_id JOIN threads top ON top.id = m.top_thread_id
    WHERE top.workspace_id = ${workspaceId} ORDER BY r.id`;
  const lore = yield* sql<{ id: string; text: string; updatedAt: number }>`SELECT id, text, updated_at AS updatedAt
    FROM intels WHERE scope = 'Workspace' AND workspace_id = ${workspaceId} ORDER BY id`;
  const threads = yield* sql`SELECT t.id, t.parent_id, t.state, t.generation, t.workspace_id FROM threads t
    JOIN missions m ON m.id = t.mission_id JOIN threads top ON top.id = m.top_thread_id
    WHERE top.workspace_id = ${workspaceId} AND ${isVisibleQuestOf(sql)} ORDER BY t.id`;
  const working: string[] = [];
  const quests: OutpostArchiveQuest[] = [];
  for (const mission of missions) {
    const ids = yield* readWorkingIds(mission.id);
    working.push(...ids);
    if (mission.isRitual === 0 && standingOf(mission.ending) !== "archived")
      quests.push({ id: mission.id as MissionId, isWorking: ids.length > 0, title: mission.title });
  }
  // Even an idle descendant waiting for a running slot changes what the owner is archiving.
  const snapshot = createHash("sha256")
    .update(JSON.stringify({ lore, missions, outpost, rituals, threads, working }))
    .digest("hex");
  return {
    archivedAt: outpost.archivedAt,
    loreCount: lore.length,
    outpost: { id: outpost.id, name: outpost.name, path: outpost.path, realmId: outpost.realmId },
    questCount: missions.filter((mission) => mission.isRitual === 0).length,
    quests,
    rituals: rituals.map((ritual) => ({ id: ritual.id, isOn: ritual.isOn === 1, title: ritual.title })),
    snapshot,
    workingCount: working.length,
  } satisfies OutpostArchivePreview;
});

/** Archived outposts remain discoverable even when they contain no quests; those archived with a Realm come back with it, so they are left out. */
export const listArchivedOutposts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ id: string }>`SELECT id FROM workspaces
    WHERE archived_at IS NOT NULL AND realm_id IN (SELECT id FROM realms WHERE archived_at IS NULL) ORDER BY name`;
  return yield* Effect.forEach(rows, (row) => previewOutpostArchive(row.id));
});

/** Matches the canonical folder without reviving the archived outpost as a side effect. */
export const findArchivedOutpost = Effect.fn("findArchivedOutpost")(function* (path: string) {
  const sql = yield* SqlClient.SqlClient;
  const folder = yield* realFolderOf(path);
  if (folder === null) return yield* invalid(`No folder at ${path}.`);
  const [row] = yield* sql<{ id: string }>`SELECT id FROM workspaces
    WHERE path = ${folder} AND archived_at IS NOT NULL`;
  return row === undefined ? null : yield* previewOutpostArchive(row.id);
});

const requireSnapshot = Effect.fn("requireOutpostSnapshot")(function* (workspaceId: string, snapshot: string) {
  const current = yield* previewOutpostArchive(workspaceId);
  if (snapshot !== current.snapshot)
    return yield* new ServiceFailure({
      kind: "StaleVersion",
      message: "The outpost changed. Review it again before continuing.",
    });
  return current;
});

/** Switches the Rituals of these quests off and stops their runs underway; each stays in the Rituals with its instruction and history. Returns the turns to cancel. */
export const switchRitualsOff = Effect.fn("switchRitualsOff")(function* (missionIds: ReadonlyArray<string>) {
  const sql = yield* SqlClient.SqlClient;
  const turnsToCancel: string[] = [];
  for (const id of missionIds) {
    const ids = yield* readWorkingIds(id);
    yield* haltThreads(ids, "Stopped");
    turnsToCancel.push(...ids);
    yield* sql`UPDATE rituals SET is_on = 0, next_run_at = NULL WHERE mission_id = ${id}`;
  }
  return turnsToCancel;
});

/**
 * Archives the outpost in one transaction: the quests the owner chose go to the Borderlands, every other quest is
 * archived, and the Rituals are switched off and stopped, then the turns at work are cancelled. Quests at work
 * cannot be chosen, since a move never stops threads.
 */
export const archiveOutpost = Effect.fn("archiveOutpost")(function* (
  workspaceId: string,
  snapshot: string,
  movedQuestIds: ReadonlyArray<string> = [],
) {
  const current = yield* requireSnapshot(workspaceId, snapshot);
  if (current.archivedAt !== null) return yield* invalid("This outpost is already archived.");
  const sql = yield* SqlClient.SqlClient;
  const moved = new Set(movedQuestIds);
  for (const id of moved) {
    const quest = current.quests.find((each) => each.id === id);
    if (quest === undefined)
      return yield* invalid("Only an active quest of this outpost can be taken out of this outpost.");
    if (quest.isWorking)
      return yield* invalid(`"${quest.title}" is at work. Stop it first, or leave it to be archived with the outpost.`);
  }
  const turnsToCancel: string[] = [];
  const threadsToWake: string[] = [];
  for (const id of moved) {
    const move = yield* moveQuest(id, null);
    threadsToWake.push(...move.followUps.threadsToWake);
  }
  const quests = yield* sql<{ id: string; ending: string | null }>`SELECT m.id, m.ending FROM ${questsFrom(sql)}
    WHERE top.workspace_id = ${workspaceId} AND ${isVisibleQuestOf(sql)}
    AND NOT EXISTS (SELECT 1 FROM rituals r WHERE r.mission_id = m.id)`;
  for (const quest of quests) {
    if (standingOf(quest.ending) === "archived") continue;
    yield* sql`INSERT INTO outpost_archived_quests (workspace_id, mission_id, previous_ending)
      VALUES (${workspaceId}, ${quest.id}, ${quest.ending})`;
    const ids = yield* readWorkingIds(quest.id);
    const ended = yield* endMission(quest.id, "Archived", JSON.stringify(ids), "outpost archive");
    turnsToCancel.push(...ended.followUps.turnsToCancel);
  }
  const ritualMissions = yield* sql<{ id: string }>`SELECT r.mission_id AS id FROM rituals r
    JOIN missions m ON m.id = r.mission_id JOIN threads top ON top.id = m.top_thread_id
    WHERE top.workspace_id = ${workspaceId}`;
  turnsToCancel.push(...(yield* switchRitualsOff(ritualMissions.map((ritual) => ritual.id))));
  const now = yield* Clock.currentTimeMillis;
  yield* sql`UPDATE workspaces SET archived_at = ${now} WHERE id = ${workspaceId}`;
  return changed(null, { threadsToWake, turnsToCancel });
});

/** Recovers the same outpost, optionally clearing only its lore and keeping all old quests archived. */
export const restoreOutpost = Effect.fn("restoreOutpost")(function* (given: typeof RestoreOutpost.Type) {
  const current = yield* requireSnapshot(given.workspaceId, given.snapshot);
  if (current.archivedAt === null) return yield* invalid("This outpost is not archived.");
  yield* requireOutpostRealmActive(given.workspaceId);
  const sql = yield* SqlClient.SqlClient;
  yield* validateOutpostName(
    given.appearance?.name ?? current.outpost.name,
    given.workspaceId,
    given.allowDuplicateName ?? false,
    current.outpost.realmId,
  );
  if (given.appearance !== null) {
    yield* renameOutpost(current.outpost.id, given.appearance.name, given.allowDuplicateName ?? false);
  }
  if (given.shouldStartAfresh) {
    const lore = yield* sql<{ id: string }>`SELECT id FROM intels
      WHERE scope = 'Workspace' AND workspace_id = ${given.workspaceId}`;
    for (const entry of lore) yield* deleteLoreEntryByOwner(entry.id);
  } else {
    const quests = yield* sql<{ id: string; ending: string | null }>`SELECT a.mission_id AS id,
      a.previous_ending AS ending FROM outpost_archived_quests a
      JOIN missions m ON m.id = a.mission_id JOIN threads top ON top.id = m.top_thread_id
      WHERE a.workspace_id = ${given.workspaceId} AND top.workspace_id = ${given.workspaceId}`;
    for (const quest of quests) {
      yield* sql`UPDATE missions SET ending = ${quest.ending} WHERE id = ${quest.id}`;
      yield* updateJournal(quest.id, { kind: "user" }, "Reopened with the outpost by the user", null);
    }
  }
  yield* sql`DELETE FROM outpost_archived_quests WHERE workspace_id = ${given.workspaceId}`;
  yield* sql`UPDATE workspaces SET archived_at = NULL WHERE id = ${given.workspaceId}`;
  return changed(null);
});
