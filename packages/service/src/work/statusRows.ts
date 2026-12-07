import {
  type MissionEnding,
  MissionId,
  type MissionState,
  type RealmId,
  type StatusRow,
  ThreadId,
  type ThreadState,
  WorkspaceId,
} from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { lastThreadActivityAtOf } from "./chronicle.ts";
import { emptyQuestCondition } from "./emptyQuest.ts";
import { lastSampleOf } from "./exchangeSamples.ts";
import { questStateOf, shownStatesOf } from "./missionStates.ts";
import {
  everyStanding,
  isErrandArchivedOf,
  isNotArchivedErrandOf,
  isNotBeingDeletedOf,
  isVisibleQuestOf,
  unarchivedStandings,
} from "./questVisibility.ts";

// Quests and errands of one Realm with the status shown for each (realm-workspaces, Batch 2 Status view).

type RawThreadRow = {
  readonly at: number;
  readonly ending: MissionEnding | null;
  readonly id: string;
  readonly isArchived: number;
  readonly isEmpty: number;
  readonly missionId: string;
  readonly news: string | null;
  readonly outpostId: string | null;
  readonly outpostName: string | null;
  readonly parentId: string | null;
  readonly questAt: number;
  readonly questTitle: string;
  readonly state: ThreadState;
  readonly title: string;
  readonly topThreadId: string;
};

/**
 * Reads a Realm's quests and errands whose shown status is in `statuses`.
 * Archived quests and errands are read only when `Archived` is requested. Rituals and their runs, Companion quests,
 * and Chronicler channels are excluded.
 */
export const readStatusRows = Effect.fnUntraced(function* (realmId: RealmId, statuses: ReadonlyArray<MissionState>) {
  if (statuses.length === 0) {
    const empty: ReadonlyArray<StatusRow> = [];
    return empty;
  }
  const sql = yield* SqlClient.SqlClient;
  const wanted = new Set<MissionState>(statuses);
  const shouldIncludeArchived = wanted.has("Archived");
  const standings = shouldIncludeArchived ? everyStanding : unarchivedStandings;
  const errandFilter = shouldIncludeArchived ? sql`1 = 1` : isNotArchivedErrandOf(sql, "t");
  const rawRows = yield* sql<RawThreadRow>`
    SELECT
      t.id,
      t.parent_id AS parentId,
      t.state,
      t.title,
      ${isErrandArchivedOf(sql, "t")} AS isArchived,
      ${sql.literal(lastThreadActivityAtOf("t", "m"))} AS at,
      ${sql.literal(lastSampleOf("t.id", "agent"))} AS news,
      m.id AS missionId,
      m.top_thread_id AS topThreadId,
      m.title AS questTitle,
      m.ending,
      m.last_activity_at AS questAt,
      ${sql.literal(emptyQuestCondition("m.id"))} AS isEmpty,
      t.workspace_id AS outpostId,
      w.name AS outpostName
    FROM threads t
      JOIN missions m ON m.id = t.mission_id
      JOIN threads top ON top.id = m.top_thread_id
      LEFT JOIN workspaces w ON w.id = t.workspace_id
    WHERE m.realm_id = ${realmId}
      AND ${isVisibleQuestOf(sql, standings)}
      AND ${isNotBeingDeletedOf(sql, "t")}
      AND ${errandFilter}
      AND NOT EXISTS (SELECT 1 FROM rituals r WHERE r.mission_id = m.id)
    ORDER BY m.last_activity_at DESC, t.rowid ASC`;

  const byMission = Map.groupBy(rawRows, (row) => row.missionId);
  const rows: StatusRow[] = [];
  for (const tree of byMission.values()) {
    const top = tree.find((row) => row.id === row.topThreadId);
    if (top === undefined) continue;
    const shownStates = shownStatesOf(
      tree.map((row) => ({
        id: row.id,
        isArchived: row.isArchived === 1,
        parentId: row.parentId,
        state: row.state,
      })),
    );
    const otherActiveStates = tree
      .filter((row) => row.id !== row.topThreadId && row.isArchived === 0)
      .map((row) => row.state);
    const questStatus: MissionState =
      top.ending === "Archived"
        ? "Archived"
        : top.ending === "Fulfilled"
          ? "Fulfilled"
          : questStateOf(top.state, otherActiveStates, top.isEmpty === 1);

    if (wanted.has(questStatus)) {
      rows.push({
        at: top.questAt,
        isErrand: false,
        missionId: MissionId.make(top.missionId),
        news: top.news,
        outpostId: top.outpostId === null ? null : WorkspaceId.make(top.outpostId),
        outpostName: top.outpostName,
        questTitle: top.questTitle,
        status: questStatus,
        threadId: ThreadId.make(top.id),
        title: top.questTitle,
      });
    }

    for (const thread of tree) {
      if (thread.id === thread.topThreadId) continue;
      const errandStatus: MissionState =
        thread.isArchived === 1 || thread.ending === "Archived"
          ? "Archived"
          : (shownStates.get(thread.id) ?? thread.state);
      if (!wanted.has(errandStatus)) continue;
      rows.push({
        at: thread.at,
        isErrand: true,
        missionId: MissionId.make(thread.missionId),
        news: thread.news,
        outpostId: thread.outpostId === null ? null : WorkspaceId.make(thread.outpostId),
        outpostName: thread.outpostName,
        questTitle: thread.questTitle,
        status: errandStatus,
        threadId: ThreadId.make(thread.id),
        title: thread.title,
      });
    }
  }
  return rows.sort((current, next) => next.at - current.at || current.threadId.localeCompare(next.threadId));
});
