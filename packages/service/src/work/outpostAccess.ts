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

/** Whether a quest's containing outpost is archived, independent of an errand's own attachment. */
export const isQuestOutpostArchived = Effect.fn("isQuestOutpostArchived")(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`SELECT w.id FROM missions m JOIN threads top ON top.id = m.top_thread_id
    JOIN workspaces w ON w.id = top.workspace_id WHERE m.id = ${missionId} AND w.archived_at IS NOT NULL`;
  return rows.length > 0;
});

/** Keeps an archived outpost's quests dormant until the outpost is explicitly restored. */
export const requireActiveQuestOutpost = Effect.fn("requireActiveQuestOutpost")(function* (missionId: string) {
  if (yield* isQuestOutpostArchived(missionId))
    return yield* invalid("Restore this archived outpost before continuing its quests.");
});
