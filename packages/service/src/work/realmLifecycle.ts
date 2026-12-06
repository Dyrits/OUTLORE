import { defaultRealmId, type RealmDeletePreview, type RealmId, WorkspaceId } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound, ServiceFailure } from "../core/index.ts";
import { borderlandsChannelOf } from "./channels.ts";
import { deleteQuests } from "./deleting.ts";
import { endMission, readWorkingIds } from "./ending.ts";
import { changed } from "./followUps.ts";
import { updateJournal } from "./journal.ts";
import { haltThreads, isAtWorkOf } from "./lifecycle.ts";
import { archiveOutpost, previewOutpostArchive, restoreOutpost, switchRitualsOff } from "./outpostLifecycle.ts";
import {
  isHostChroniclerOf,
  isNotBeingDeletedOf,
  isQuestKindOf,
  isVisibleQuestOf,
  moveHostChroniclers,
  questsFrom,
  standingOf,
} from "./questVisibility.ts";
import { readRealm, requireActiveRealm, requireUniqueRealmName } from "./realms.ts";

// Archiving, restoring, and permanently erasing a Realm (realm-workspaces, Deleting and archiving a Realm).

/**
 * Counts what a Realm keeps: every Outpost, quest of any non-Chronicler kind or standing (Rituals, Companions' quests,
 * and archived ones included), lore of the Realm and its Outposts, and messages in the Realm's Borderlands channel.
 * Deleting a Realm warns with these counts and treats a Realm as empty only when all four are zero.
 */
const countRealmContent = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [outposts] = yield* sql<{
    count: number;
  }>`SELECT COUNT(*) AS count FROM workspaces WHERE realm_id = ${realmId}`;
  const [quests] = yield* sql<{ count: number }>`
    SELECT COUNT(*) AS count FROM missions m
    WHERE m.realm_id = ${realmId} AND NOT (${isQuestKindOf(sql, "chronicler")})`;
  const [lore] = yield* sql<{ count: number }>`
    SELECT COUNT(*) AS count FROM intels
    WHERE realm_id = ${realmId}
      OR workspace_id IN (SELECT id FROM workspaces WHERE realm_id = ${realmId})`;
  const [borderlandsMessages] = yield* sql<{ count: number }>`
    SELECT COUNT(*) AS count FROM messages msg
    JOIN missions m ON m.id = msg.mission_id
    WHERE ${isQuestKindOf(sql, "chronicler")} AND m.chronicler_channel = ${borderlandsChannelOf(realmId)}`;
  return {
    borderlandsMessageCount: borderlandsMessages?.count ?? 0,
    loreCount: lore?.count ?? 0,
    outpostCount: outposts?.count ?? 0,
    questCount: quests?.count ?? 0,
  } satisfies RealmDeletePreview;
});

/** Whether two sets of counts are equal, field by field. */
const isSameCounts = (left: RealmDeletePreview, right: RealmDeletePreview) =>
  left.borderlandsMessageCount === right.borderlandsMessageCount &&
  left.loreCount === right.loreCount &&
  left.outpostCount === right.outpostCount &&
  left.questCount === right.questCount;

/** Counts the Outposts, quests (Rituals and archived ones included), and lore entries shown in the delete-Realm confirmation warning. */
export const previewRealmDelete = Effect.fn("previewRealmDelete")(function* (realmId: RealmId) {
  yield* requireActiveRealm(realmId);
  return yield* countRealmContent(realmId);
});

/**
 * Moves the host's Chronicler conversations out of a Realm that is going, to Iskios or else the first other active Realm:
 * they belong to the host, so no Realm takes them with it (realm-workspaces, Deleting and archiving a Realm).
 */
const releaseHostChroniclers = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [other] = yield* sql<{ id: string }>`
    SELECT id FROM realms WHERE archived_at IS NULL AND id != ${realmId}
    ORDER BY id = ${defaultRealmId} DESC, position ASC, created_at ASC LIMIT 1`;
  if (other !== undefined) yield* moveHostChroniclers(realmId, other.id);
});

/** Archives a non-empty Realm with its active Outposts, Borderlands quests, and Borderlands Rituals in one transaction. */
const archiveRealm = Effect.fn("archiveRealm")(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const turnsToCancel: string[] = [];
  const threadsToWake: string[] = [];
  const outposts = yield* sql<{ id: string }>`
    SELECT id FROM workspaces WHERE realm_id = ${realmId} AND archived_at IS NULL ORDER BY id`;
  for (const outpost of outposts) {
    yield* sql`INSERT INTO realm_archived_outposts (realm_id, workspace_id) VALUES (${realmId}, ${outpost.id})`;
    const preview = yield* previewOutpostArchive(outpost.id);
    const archived = yield* archiveOutpost(outpost.id, preview.snapshot, []);
    turnsToCancel.push(...archived.followUps.turnsToCancel);
    threadsToWake.push(...archived.followUps.threadsToWake);
  }
  const quests = yield* sql<{ id: string; ending: string | null }>`
    SELECT m.id, m.ending FROM ${questsFrom(sql)}
    WHERE m.realm_id = ${realmId} AND top.workspace_id IS NULL AND ${isVisibleQuestOf(sql)}
      AND NOT EXISTS (SELECT 1 FROM rituals r WHERE r.mission_id = m.id)`;
  for (const quest of quests) {
    if (standingOf(quest.ending) === "archived") continue;
    yield* sql`INSERT INTO realm_archived_quests (realm_id, mission_id, previous_ending)
      VALUES (${realmId}, ${quest.id}, ${quest.ending})`;
    const ids = yield* readWorkingIds(quest.id);
    // Passing "outpost archive" keeps empty quests archived with the Realm instead of erasing them silently.
    const ended = yield* endMission(quest.id, "Archived", JSON.stringify(ids), "outpost archive");
    turnsToCancel.push(...ended.followUps.turnsToCancel);
  }
  const ritualMissions = yield* sql<{ id: string }>`
    SELECT r.mission_id AS id FROM rituals r
    JOIN missions m ON m.id = r.mission_id JOIN threads top ON top.id = m.top_thread_id
    WHERE m.realm_id = ${realmId} AND top.workspace_id IS NULL`;
  turnsToCancel.push(...(yield* switchRitualsOff(ritualMissions.map((ritual) => ritual.id))));
  const companionThreads = yield* sql<{ id: string }>`
    SELECT t.id FROM threads t JOIN missions m ON m.id = t.mission_id
    WHERE (m.realm_id = ${realmId} AND m.is_companion = 1
        OR ${isQuestKindOf(sql, "chronicler")} AND m.chronicler_channel = ${borderlandsChannelOf(realmId)})
      AND ${isNotBeingDeletedOf(sql, "t")} AND ${isAtWorkOf(sql, "t")}
    ORDER BY t.id`;
  const companionIds = companionThreads.map((thread) => thread.id);
  if (companionIds.length > 0) {
    yield* haltThreads(companionIds, "Stopped");
    turnsToCancel.push(...companionIds);
  }
  yield* sql`UPDATE missions SET ending = 'Archived'
    WHERE ${isQuestKindOf(sql, "chronicler", "missions")} AND chronicler_channel = ${borderlandsChannelOf(realmId)}`;
  const now = yield* Clock.currentTimeMillis;
  yield* sql`UPDATE realms SET archived_at = ${now} WHERE id = ${realmId}`;
  return changed(null, { threadsToWake, turnsToCancel });
});

/**
 * Deletes an empty Realm at once or archives one that holds anything; refuses the last active Realm, and a Realm whose
 * counts are no longer the `confirmed` ones the owner saw (a client that sends none skips that check).
 */
export const deleteRealm = Effect.fn("deleteRealm")(function* (realmId: RealmId, confirmed: RealmDeletePreview | null) {
  const sql = yield* SqlClient.SqlClient;
  yield* requireActiveRealm(realmId);
  const [active] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM realms WHERE archived_at IS NULL`;
  if ((active?.count ?? 0) <= 1) return yield* invalid("The last Realm cannot be deleted.");
  const counts = yield* countRealmContent(realmId);
  if (confirmed !== null && !isSameCounts(counts, confirmed)) {
    return yield* new ServiceFailure({
      kind: "StaleVersion",
      message: "What the Realm holds changed. Review the warning again before deleting it.",
    });
  }
  yield* releaseHostChroniclers(realmId);
  if (counts.borderlandsMessageCount + counts.loreCount + counts.outpostCount + counts.questCount === 0) {
    // An empty Borderlands channel row may exist if the Realm was opened once without writing; drop it with the Realm.
    const [emptyBorderlands] = yield* sql<{ id: string }>`
      SELECT id FROM missions
      WHERE ${isQuestKindOf(sql, "chronicler", "missions")}
        AND chronicler_channel = ${borderlandsChannelOf(realmId)}`;
    if (emptyBorderlands !== undefined) {
      yield* sql`UPDATE threads SET is_deleting = 1 WHERE mission_id = ${emptyBorderlands.id}`;
      yield* sql`DELETE FROM journal_entries WHERE mission_id = ${emptyBorderlands.id}`;
      yield* sql`DELETE FROM journals WHERE mission_id = ${emptyBorderlands.id}`;
      yield* sql`DELETE FROM threads WHERE mission_id = ${emptyBorderlands.id}`;
      yield* sql`DELETE FROM missions WHERE id = ${emptyBorderlands.id}`;
    }
    yield* sql`DELETE FROM realms WHERE id = ${realmId}`;
    return changed(null);
  }
  return yield* archiveRealm(realmId);
});

/** Restores an archived Realm with the Outposts and quests archived with it, renaming it when its own name is taken. */
export const restoreRealm = Effect.fn("restoreRealm")(function* (realmId: RealmId, name?: string) {
  const sql = yield* SqlClient.SqlClient;
  const realm = yield* readRealm(realmId);
  if (realm === null) return yield* notFound(`Realm ${realmId} not found.`);
  if (realm.archivedAt === null) return yield* invalid("This Realm is not archived.");
  const [erasing] = yield* sql<{ id: string }>`
    SELECT t.id FROM threads t JOIN missions m ON m.id = t.mission_id
    WHERE m.realm_id = ${realm.id} AND NOT ${isNotBeingDeletedOf(sql, "t")} LIMIT 1`;
  if (erasing !== undefined)
    return yield* invalid("Something in this Realm is being erased. Try again once it is done.");
  const nextName = name === undefined ? realm.name : name.trim();
  yield* requireUniqueRealmName(nextName, realm.id);
  // Clear the Realm's archived flag first so restoring its Outposts sees an active Realm.
  yield* sql`UPDATE realms SET name = ${nextName}, archived_at = NULL WHERE id = ${realm.id}`;
  const outposts = yield* sql<{ id: string }>`
    SELECT workspace_id AS id FROM realm_archived_outposts WHERE realm_id = ${realm.id} ORDER BY workspace_id`;
  for (const outpost of outposts) {
    const preview = yield* previewOutpostArchive(outpost.id);
    // Outpost names are labels rather than unique keys, so restoring a Realm whole keeps its archived Outposts even if another active Outpost reused a name.
    yield* restoreOutpost({
      _tag: "RestoreOutpost",
      allowDuplicateName: true,
      appearance: null,
      shouldStartAfresh: false,
      snapshot: preview.snapshot,
      workspaceId: WorkspaceId.make(outpost.id),
    });
  }
  yield* sql`DELETE FROM realm_archived_outposts WHERE realm_id = ${realm.id}`;
  const quests = yield* sql<{ id: string; ending: string | null }>`
    SELECT a.mission_id AS id, a.previous_ending AS ending FROM realm_archived_quests a
    JOIN missions m ON m.id = a.mission_id WHERE a.realm_id = ${realm.id}`;
  for (const quest of quests) {
    yield* sql`UPDATE missions SET ending = ${quest.ending} WHERE id = ${quest.id}`;
    yield* updateJournal(quest.id, { kind: "user" }, "Reopened with the Realm by the user", null);
  }
  yield* sql`DELETE FROM realm_archived_quests WHERE realm_id = ${realm.id}`;
  yield* sql`UPDATE missions SET ending = NULL
    WHERE ${isQuestKindOf(sql, "chronicler", "missions")} AND chronicler_channel = ${borderlandsChannelOf(realm.id)}`;
  return yield* requireActiveRealm(realm.id);
});

/** Erases a Realm's own lore, Outposts, connector choices, and row inside the quest-erasing transaction. */
const eraseRealmRecords = Effect.fn("eraseRealmRecords")(function* (
  realmId: RealmId,
  outpostIds: ReadonlyArray<string>,
) {
  const sql = yield* SqlClient.SqlClient;
  const loreRows =
    outpostIds.length === 0
      ? yield* sql<{ id: string }>`SELECT id FROM intels WHERE realm_id = ${realmId}`
      : yield* sql<{ id: string }>`
          SELECT id FROM intels WHERE realm_id = ${realmId} OR workspace_id IN ${sql.in(outpostIds)}`;
  const loreIds = loreRows.map((row) => row.id);
  if (loreIds.length > 0) {
    yield* sql`DELETE FROM intel_history WHERE intel_id IN ${sql.in(loreIds)}`;
    yield* sql`DELETE FROM intel_uses WHERE intel_id IN ${sql.in(loreIds)}`;
    yield* sql`DELETE FROM intel_changes WHERE intel_id IN ${sql.in(loreIds)}`;
    yield* sql`DELETE FROM intels WHERE id IN ${sql.in(loreIds)}`;
  }
  yield* sql`DELETE FROM intel_changes WHERE scope_realm_id = ${realmId} OR previous_realm_id = ${realmId}`;
  if (outpostIds.length > 0) {
    yield* sql`DELETE FROM intel_changes WHERE scope_workspace_id IN ${sql.in(outpostIds)}`;
    yield* sql`DELETE FROM intel_uses WHERE workspace_id IN ${sql.in(outpostIds)}`;
    yield* sql`DELETE FROM connector_choices WHERE workspace_id IN ${sql.in(outpostIds)}`;
    yield* sql`DELETE FROM outpost_archived_quests WHERE workspace_id IN ${sql.in(outpostIds)}`;
  }
  yield* sql`DELETE FROM connector_choices WHERE realm_id = ${realmId}`;
  yield* sql`DELETE FROM workspaces WHERE realm_id = ${realmId}`;
  yield* releaseHostChroniclers(realmId);
  yield* sql`DELETE FROM realms WHERE id = ${realmId}`;
});

/** Refuses an erase asked of an archive the Realm has left: it was restored since, even if it was archived again. */
export const requireSameArchive = Effect.fnUntraced(function* (realmId: RealmId, archivedAt: number) {
  const current = yield* readRealm(realmId);
  if (current === null) return yield* notFound(`Realm ${realmId} not found.`);
  if (current.archivedAt !== archivedAt)
    return yield* invalid("This Realm was restored or archived again since the erase was asked: nothing was erased.");
});

/**
 * Permanently erases an archived Realm and every quest, Outpost, lore entry, and connector choice it holds, as long as it
 * is still in the archive made at `archivedAt`, the one the owner saw.
 */
export const eraseRealm = Effect.fn("eraseRealm")(function* (realmId: RealmId, archivedAt: number) {
  const sql = yield* SqlClient.SqlClient;
  const realm = yield* readRealm(realmId);
  if (realm === null) return yield* notFound(`Realm ${realmId} not found.`);
  if (realm.archivedAt === null) return yield* invalid("This Realm must be archived before it can be erased.");
  const outposts = yield* sql<{ id: string }>`SELECT id FROM workspaces WHERE realm_id = ${realmId}`;
  const outpostIds = outposts.map((row) => row.id);
  const isOfRealm =
    outpostIds.length === 0
      ? sql`m.realm_id = ${realmId}`
      : sql`(m.realm_id = ${realmId}
          OR m.chronicler_channel IN ${sql.in(outpostIds)}
          OR m.id IN (SELECT mission_id FROM threads WHERE workspace_id IN ${sql.in(outpostIds)}))`;
  const missions = yield* sql<{ id: string }>`
    SELECT m.id FROM missions m WHERE ${isOfRealm} AND NOT (${isHostChroniclerOf(sql)})`;
  yield* deleteQuests(
    missions.map((row) => row.id),
    eraseRealmRecords(realmId, outpostIds),
    requireSameArchive(realmId, archivedAt),
  );
  return null;
});
