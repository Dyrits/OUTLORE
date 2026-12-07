import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid } from "../core/index.ts";

/** Prevents attachment to a hidden outpost without the owner's explicit recovery choice. */
export const requireActiveOutpost = Effect.fn("requireActiveOutpost")(function* (workspaceId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [outpost] = yield* sql<{ archivedAt: number | null }>`SELECT archived_at AS archivedAt
    FROM workspaces WHERE id = ${workspaceId}`;
  if (outpost === undefined) return yield* invalid("No such outpost.");
  if (outpost.archivedAt !== null) return yield* invalid("Restore this archived outpost before using it.");
});

/** Whether a quest's Realm is archived (including Borderlands channels, which have no Outpost). */
export const isQuestRealmArchived = Effect.fn("isQuestRealmArchived")(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`SELECT r.id FROM missions m JOIN realms r ON r.id = m.realm_id
    WHERE m.id = ${missionId} AND r.archived_at IS NOT NULL`;
  return rows.length > 0;
});

/** Whether a quest's containing outpost is archived, independent of an errand's own attachment. */
export const isQuestOutpostArchived = Effect.fn("isQuestOutpostArchived")(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`SELECT w.id FROM missions m JOIN threads top ON top.id = m.top_thread_id
    JOIN workspaces w ON w.id = top.workspace_id WHERE m.id = ${missionId} AND w.archived_at IS NOT NULL`;
  return rows.length > 0;
});

/** Refuses a quest or Outpost whose Realm is archived: it comes back only with its Realm, never alone. */
const requireRealmNotArchived = Effect.fn("requireRealmNotArchived")(function* (realmName: string | undefined) {
  if (realmName !== undefined) return yield* invalid(`Restore the Realm "${realmName}" to bring this back.`);
});

/** Keeps an archived Outpost's quests dormant until the Outpost is restored, and those of an archived Realm until the Realm is. */
export const requireActiveQuestOutpost = Effect.fn("requireActiveQuestOutpost")(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [realm] = yield* sql<{ name: string }>`SELECT r.name FROM missions m JOIN realms r ON r.id = m.realm_id
    WHERE m.id = ${missionId} AND r.archived_at IS NOT NULL`;
  yield* requireRealmNotArchived(realm?.name);
  if (yield* isQuestOutpostArchived(missionId))
    return yield* invalid("Restore this archived outpost before continuing its quests.");
});

/** Keeps an Outpost archived with its Realm out of an individual restore: it comes back with the Realm. */
export const requireOutpostRealmActive = Effect.fn("requireOutpostRealmActive")(function* (workspaceId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [realm] = yield* sql<{ name: string }>`SELECT r.name FROM workspaces w JOIN realms r ON r.id = w.realm_id
    WHERE w.id = ${workspaceId} AND r.archived_at IS NOT NULL`;
  yield* requireRealmNotArchived(realm?.name);
});
