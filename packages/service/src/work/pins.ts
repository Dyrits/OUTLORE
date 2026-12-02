import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";
import { isQuestStandingOf, isVisibleQuest, unarchivedStandings } from "./questVisibility.ts";

// A Pin is the owner's shortcut to an Outpost or quest, stored on the host. It is kept while the Outpost or quest is
// archived but shown only while it is not, so restoring brings the Pin back (realm-workspaces, Pins).

/** The Pin a quest shows, as a column: its stored Pin unless the quest is archived. */
export const shownQuestPinOf = (sql: SqlClient.SqlClient, quest = "m") =>
  sql`CASE WHEN ${isQuestStandingOf(sql, ["archived"], quest)} THEN NULL ELSE ${sql.literal(`${quest}.pinned_at`)} END`;

/** The Pin an Outpost shows, as a column: its stored Pin unless the Outpost is archived. */
export const shownOutpostPinOf = (sql: SqlClient.SqlClient, outpost = "w") =>
  sql.literal(`CASE WHEN ${outpost}.archived_at IS NULL THEN ${outpost}.pinned_at ELSE NULL END`);

/** Pins or unpins an Outpost on the host so it appears first on the Outposts line on every device; an archived Outpost cannot be pinned. */
export const pinOutpost = Effect.fnUntraced(function* (outpostId: WorkspaceId, isPinned: boolean) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{
    archivedAt: number | null;
  }>`SELECT archived_at AS archivedAt FROM workspaces WHERE id = ${outpostId}`;
  if (row === undefined) return yield* notFound(`Outpost ${outpostId} not found.`);
  if (isPinned && row.archivedAt !== null)
    return yield* invalid("An archived Outpost cannot be pinned. Restore it first.");
  const pinnedAt = isPinned ? yield* Clock.currentTimeMillis : null;
  yield* sql`UPDATE workspaces SET pinned_at = ${pinnedAt} WHERE id = ${outpostId}`;
  return null;
});

/** Pins or unpins one of the owner's quests on the host so its shortcut follows the Realm to every device; an archived quest cannot be pinned. */
export const pinQuest = Effect.fnUntraced(function* (missionId: MissionId, isPinned: boolean) {
  const sql = yield* SqlClient.SqlClient;
  if (!(yield* isVisibleQuest(missionId))) return yield* notFound(`Quest ${missionId} not found.`);
  if (isPinned && !(yield* isVisibleQuest(missionId, unarchivedStandings)))
    return yield* invalid("An archived quest cannot be pinned. Restore it first.");
  const pinnedAt = isPinned ? yield* Clock.currentTimeMillis : null;
  yield* sql`UPDATE missions SET pinned_at = ${pinnedAt} WHERE id = ${missionId}`;
  return null;
});
