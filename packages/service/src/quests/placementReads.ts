import type { RealmId, WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { isQuestKindOf } from "./questVisibility.ts";

// Where a quest is, as stored (realm-workspaces, Quests and Outposts): in its Outpost's Realm, or in the Borderlands of
// the Realm it carries itself. Deciding where a quest goes, and moving it, is work/questPlacement.ts.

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
