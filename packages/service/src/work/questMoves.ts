import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { changed, unchanged } from "../command/index.ts";
import { invalid, notFound } from "../core/index.ts";
import { isNotBeingDeletedOf, isVisibleQuestOf, questsFrom, readQuestPlacement } from "../quests/index.ts";
import { updateJournal } from "./journal.ts";
import { isHeldForOf, isRunningOf, releaseThread } from "./lifecycle.ts";
import { requireActiveOutpost } from "./outpostAccess.ts";
import { placeQuestOrigin } from "./questOrigins.ts";
import { placeQuest, resolvePlacementRealm } from "./questPlacement.ts";

// Quest moves (mission-tracking, Quest placement and moves): a quest's outpost is its top thread's workspace, inherited
// by its errands, so a move rewrites that one column across the whole tree. Outpost lore and standing permissions
// are keyed by the same id, so they follow the destination without being copied.

/**
 * Moves a quest, with every thread of its tree, to an outpost or, with null, to the Borderlands. Refused for an unknown
 * quest or outpost, and while any thread of the tree is in a turn: a move never stops threads. A move to where the quest
 * already is changes nothing.
 *
 * A thread held only for its missing folder (workspace-attachment, Missing folder) is freed and woken: the folder it
 * waited on is no longer its own, and its kept messages run at the destination, or return it to Attention there.
 *
 * Threads keep their harness sessions: a resumed Claude Code session keeps its conversation and its cached prefix when
 * the folder changes (probe, 2026-11-11, Claude Code 2.1.322) and takes the new folder from the system part of the
 * turn. What the thread must learn, that it was moved and where it works now, goes into the journal, which every turn's
 * note carries. Files, branches, and own copies are not touched.
 */
export const moveQuest = Effect.fn("moveQuest")(function* (missionId: string, outpostId: string | null) {
  const sql = yield* SqlClient.SqlClient;
  const [mission] = yield* sql<{
    topThreadId: string;
  }>`SELECT m.top_thread_id AS topThreadId FROM ${questsFrom(sql)} WHERE m.id = ${missionId} AND ${isVisibleQuestOf(sql)}`;
  if (mission === undefined) return yield* notFound("No such quest.");
  const placement = yield* readQuestPlacement(missionId);
  if (placement === null) return yield* notFound("No such quest.");
  if (outpostId !== null) yield* requireActiveOutpost(outpostId);
  // A quest never changes Realm, so an Outpost of another Realm is refused before anything else is looked at.
  yield* resolvePlacementRealm(outpostId, placement.realmId);
  const [destination] =
    outpostId === null
      ? [{ name: null, path: null }]
      : yield* sql<{
          name: string | null;
          path: string | null;
        }>`SELECT name, path FROM workspaces WHERE id = ${outpostId}`;
  if (destination === undefined) return yield* invalid("No such outpost.");
  const [running] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM threads
    WHERE mission_id = ${missionId} AND ${isRunningOf(sql, "threads")}`;
  if ((running?.count ?? 0) > 0)
    return yield* invalid("A thread of this quest is at work. Stop it, then move the quest.");
  const [misplaced] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM threads
    WHERE mission_id = ${missionId} AND workspace_id IS NOT ${outpostId}`;
  if ((misplaced?.count ?? 0) === 0) return unchanged(null);
  const [source] = yield* sql<{ workspaceId: string | null; name: string | null }>`SELECT w.id AS workspaceId,
    w.name FROM missions m
    JOIN threads top ON top.id = m.top_thread_id LEFT JOIN workspaces w ON w.id = top.workspace_id
    WHERE m.id = ${missionId}`;
  yield* placeQuest(missionId, outpostId, placement.realmId);
  // The move goes to History as a routine event (CHG-0569): where the quest came from and went, once per move.
  const at = yield* Clock.currentTimeMillis;
  yield* sql`INSERT INTO quest_moves (id, mission_id, from_workspace_id, to_workspace_id, at)
    VALUES (${crypto.randomUUID()}, ${missionId}, ${source?.workspaceId ?? null}, ${outpostId}, ${at})`;
  yield* placeQuestOrigin(mission.topThreadId);
  const held = yield* sql<{ id: string }>`SELECT t.id FROM threads t
    WHERE t.mission_id = ${missionId} AND ${isHeldForOf(sql, "MissingWorkspace")} AND ${isNotBeingDeletedOf(sql)}`;
  for (const thread of held) yield* releaseThread(thread.id);
  const where = destination.path === null ? "no folder: it works in its own scratch folder" : destination.path;
  yield* updateJournal(
    missionId,
    { kind: "user" },
    `Moved by the user from ${source?.name ?? "no outpost"} to ${destination.name ?? "no outpost"} (${where}). Earlier messages may refer to the former place; the outpost lore available now is the destination's.`,
    null,
  );
  return changed(null, { threadsToWake: held.map((thread) => thread.id) });
});
