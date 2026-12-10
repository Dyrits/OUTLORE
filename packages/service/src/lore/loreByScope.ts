import type { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

// The lore a Realm or an Outpost holds, for those who count or list it with its place (realm-workspaces; scoped-intel).
// Erasing it is the lore store's, in loreStoreMaintenance.ts.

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

/** The ids of one Outpost's own lore, in the order their rows were last stored. */
export const listOutpostLoreIds = Effect.fnUntraced(function* (workspaceId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ id: string }>`
    SELECT id FROM intels WHERE scope = 'Workspace' AND workspace_id = ${workspaceId} ORDER BY rowid`;
  return rows.map((row) => row.id);
});
