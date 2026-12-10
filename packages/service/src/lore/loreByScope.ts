import type { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

// The lore a Realm or an Outpost holds, for those who count, list or erase it with its place (realm-workspaces;
// scoped-intel): the lore tables are read and written in this folder only.

/** Counts the lore of the Realm and of its Outposts. */
export const countRealmLore = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ count: number }>`
    SELECT COUNT(*) AS count FROM intels
    WHERE realm_id = ${realmId}
      OR workspace_id IN (SELECT id FROM workspaces WHERE realm_id = ${realmId})`;
  return row?.count ?? 0;
});

/** Reads the lore of one Outpost's own scope, in the order of its ids. */
export const readOutpostLore = Effect.fnUntraced(function* (workspaceId: string) {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<{ id: string; text: string; updatedAt: number }>`SELECT id, text, updated_at AS updatedAt
    FROM intels WHERE scope = 'Workspace' AND workspace_id = ${workspaceId} ORDER BY id`;
});

/**
 * Erases the lore of a Realm and of its Outposts with its history, uses and changes, lore the owner had already
 * deleted included: only its history says where that was. Thread lore goes with its threads (`eraseThreadsLore`).
 * Callers run it in a transaction, before the Realm's Outposts are gone.
 */
export const eraseRealmLore = Effect.fnUntraced(function* (realmId: RealmId, outpostIds: ReadonlyArray<string>) {
  const sql = yield* SqlClient.SqlClient;
  const isOfOutposts = (column: string) =>
    outpostIds.length === 0 ? sql`0` : sql`${sql.literal(column)} IN ${sql.in(outpostIds)}`;
  const lastState = "COALESCE(h.after_state, h.before_state)";
  // The history is read first: live lore is found from the lore itself, deleted lore from its last entry.
  const rows = yield* sql<{ id: string }>`
    SELECT id FROM intels WHERE realm_id = ${realmId} OR ${isOfOutposts("workspace_id")}
    UNION
    SELECT h.intel_id AS id FROM intel_history h
    WHERE h.intel_id NOT IN (SELECT id FROM intels)
      AND h.rowid = (SELECT MAX(rowid) FROM intel_history WHERE intel_id = h.intel_id AND actor != 'Fading')
      AND (json_extract(${sql.literal(lastState)}, '$.realmId') = ${realmId}
        OR ${isOfOutposts(`json_extract(${lastState}, '$.workspaceId')`)})`;
  const ids = rows.map((row) => row.id);
  if (ids.length > 0) {
    yield* sql`DELETE FROM intel_history WHERE intel_id IN ${sql.in(ids)}`;
    yield* sql`DELETE FROM intel_uses WHERE intel_id IN ${sql.in(ids)}`;
    yield* sql`DELETE FROM intel_changes WHERE intel_id IN ${sql.in(ids)}`;
    yield* sql`DELETE FROM intels WHERE id IN ${sql.in(ids)}`;
  }
  yield* sql`DELETE FROM intel_changes WHERE scope_realm_id = ${realmId} OR previous_realm_id = ${realmId}`;
  yield* sql`DELETE FROM intel_changes WHERE ${isOfOutposts("scope_workspace_id")}`;
  yield* sql`DELETE FROM intel_uses WHERE ${isOfOutposts("workspace_id")}`;
});
