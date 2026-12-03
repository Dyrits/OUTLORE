import type { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid } from "../core/index.ts";

/** Refuses a folder whose outpost, active or archived, is in another Realm than the one asked for, where it would never appear. */
export const requireFolderInRealm = Effect.fnUntraced(function* (folder: string, realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [held] = yield* sql<{ isArchived: number; isRealmArchived: number; name: string; realmName: string }>`
    SELECT w.name, r.name AS realmName, w.archived_at IS NOT NULL AS isArchived,
        r.archived_at IS NOT NULL AS isRealmArchived
      FROM workspaces w JOIN realms r ON r.id = w.realm_id
      WHERE w.path = ${folder} AND w.realm_id != ${realmId}`;
  if (held === undefined) return;
  const outpost = held.isArchived === 1 ? "archived Outpost" : "Outpost";
  const realm = held.isRealmArchived === 1 ? "archived Realm" : "Realm";
  const remedy = held.isRealmArchived === 1 ? "Restore that Realm first." : "Switch to that Realm to use it.";
  return yield* invalid(
    `This folder is the ${outpost} "${held.name}" of the ${realm} "${held.realmName}", and an Outpost stays in its Realm. ${remedy}`,
  );
});
