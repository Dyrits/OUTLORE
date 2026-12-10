import type { RealmId, WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";
import { readOutpostRealm } from "../quests/index.ts";
import { readDefaultRealmId, readRealm, requireActiveRealm } from "./realms.ts";

// Where a quest is (realm-workspaces, Quests and Outposts): a quest is in its Outpost's Realm, or in the Borderlands of the
// Realm it carries itself, and it never changes Realm, so a move is refused into an Outpost of another Realm.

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
