import type { RealmDeletePreview, RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { borderlandsChannelOf } from "./channels.ts";
import { isQuestKindOf } from "./questVisibility.ts";
import { requireActiveRealm } from "./realms.ts";

// Counting what a Realm holds before deleting it, and dropping an empty Borderlands channel on immediate delete.

/**
 * Counts what a Realm keeps: every Outpost, quest of any non-Chronicler kind or standing (Rituals, Companions' quests,
 * and archived ones included), lore of the Realm and its Outposts, and messages in the Realm's Borderlands channel.
 * Deleting a Realm warns with these counts and treats a Realm as empty only when all four are zero.
 */
export const countRealmContent = Effect.fnUntraced(function* (realmId: RealmId) {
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

/** Whether two sets of Realm delete counts are equal, field by field. */
export const isSameCounts = (left: RealmDeletePreview, right: RealmDeletePreview) =>
  left.borderlandsMessageCount === right.borderlandsMessageCount &&
  left.loreCount === right.loreCount &&
  left.outpostCount === right.outpostCount &&
  left.questCount === right.questCount;

/** Counts the Outposts, quests (Rituals and archived ones included), lore entries, and Borderlands messages shown in the delete-Realm confirmation warning. */
export const previewRealmDelete = Effect.fn("previewRealmDelete")(function* (realmId: RealmId) {
  yield* requireActiveRealm(realmId);
  return yield* countRealmContent(realmId);
});

/** Drops an empty Borderlands channel mission if one was created before deleting an empty Realm. */
export const deleteEmptyBorderlandsChannel = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [emptyBorderlands] = yield* sql<{ id: string }>`
    SELECT id FROM missions
    WHERE ${isQuestKindOf(sql, "chronicler", "missions")}
      AND chronicler_channel = ${borderlandsChannelOf(realmId)}`;
  if (emptyBorderlands === undefined) return;
  yield* sql`UPDATE threads SET is_deleting = 1 WHERE mission_id = ${emptyBorderlands.id}`;
  yield* sql`DELETE FROM journal_entries WHERE mission_id = ${emptyBorderlands.id}`;
  yield* sql`DELETE FROM journals WHERE mission_id = ${emptyBorderlands.id}`;
  yield* sql`DELETE FROM threads WHERE mission_id = ${emptyBorderlands.id}`;
  yield* sql`DELETE FROM budget_events WHERE mission_id = ${emptyBorderlands.id}`;
  yield* sql`DELETE FROM missions WHERE id = ${emptyBorderlands.id}`;
});
