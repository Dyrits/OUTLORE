import type { RealmId, WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";
import { isQuestKindOf } from "./questVisibility.ts";
import { readDefaultRealmId, readRealm, requireActiveRealm } from "./realms.ts";

// Where a quest is (realm-workspaces, Quests and Outposts): a quest is in its Outpost's Realm, or in the Borderlands of the
// Realm it carries itself, and it never changes Realm, so a move is refused into an Outpost of another Realm.

/** Authoritative placement of a quest: its Realm and optional Outpost (null for Borderlands). */
export type QuestRealmPlacement = {
  readonly outpostId: WorkspaceId | null;
  readonly realmId: RealmId;
};

/** Reads the Realm and Outpost of a quest, or null if the quest does not exist. */
export const readQuestPlacement = Effect.fnUntraced(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<QuestRealmPlacement>`
    SELECT m.realm_id AS realmId, t.workspace_id AS outpostId
    FROM missions m
    LEFT JOIN threads t ON t.id = m.top_thread_id
    WHERE m.id = ${missionId}`;
  return row === undefined ? null : { outpostId: row.outpostId, realmId: row.realmId };
});

/** Reads the Realm of the quest a thread belongs to, or null if the thread does not exist. */
export const readThreadRealm = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ realmId: RealmId }>`
    SELECT m.realm_id AS realmId FROM threads t JOIN missions m ON m.id = t.mission_id WHERE t.id = ${threadId}`;
  return row?.realmId ?? null;
});

/** Reads a channel thread's Realm, or null for the global Chronicler and any non-channel thread. */
export const readChannelRealm = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ realmId: RealmId }>`
    SELECT m.realm_id AS realmId FROM threads t JOIN missions m ON m.id = t.mission_id
    WHERE t.id = ${threadId} AND ${isQuestKindOf(sql, "chronicler")} AND m.chronicler_channel IS NOT NULL`;
  return row?.realmId ?? null;
});

/** Reads the Realm of an Outpost, or null if the Outpost does not exist. */
export const readOutpostRealm = Effect.fnUntraced(function* (outpostId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ realmId: RealmId }>`SELECT realm_id AS realmId FROM workspaces WHERE id = ${outpostId}`;
  return row?.realmId ?? null;
});

/**
 * Resolves the Realm a new quest or Outpost goes in: the Realm of its Outpost, else the given active Realm, else the default
 * active Realm. An Outpost and a Realm that disagree are refused. Historical repair may pass `allowArchivedRealm` to
 * preserve an archived Realm's placement without reopening it.
 */
export const resolvePlacementRealm = Effect.fnUntraced(function* (
  outpostId: string | null,
  realmId: RealmId | null,
  allowArchivedRealm = false,
) {
  if (outpostId !== null) {
    const outpostRealmId = yield* readOutpostRealm(outpostId);
    if (outpostRealmId === null) return yield* notFound(`Outpost ${outpostId} not found.`);
    if (realmId !== null && realmId !== outpostRealmId)
      return yield* invalid("This outpost belongs to another Realm: a quest stays in the Realm of its outpost.");
    return outpostRealmId;
  }
  if (realmId === null) return yield* readDefaultRealmId;
  if (allowArchivedRealm) {
    const realm = yield* readRealm(realmId);
    if (realm === null) return yield* notFound(`Realm ${realmId} not found.`);
    return realm.id;
  }
  return (yield* requireActiveRealm(realmId)).id;
});

/**
 * Places a quest, with every thread of its tree, in an Outpost of its own Realm or, with null, in its Realm's Borderlands.
 * An Outpost of another Realm is refused: a quest never changes Realm.
 */
export const placeQuest = Effect.fnUntraced(function* (
  missionId: string,
  outpostId: string | null,
  questRealmId: RealmId,
) {
  const sql = yield* SqlClient.SqlClient;
  yield* resolvePlacementRealm(outpostId, questRealmId);
  yield* sql`UPDATE threads SET workspace_id = ${outpostId} WHERE mission_id = ${missionId}`;
});
