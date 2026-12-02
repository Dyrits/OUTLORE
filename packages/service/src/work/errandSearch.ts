import type { ErrandMatch, RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { isErrandShownOf, isQuestKindOf, isQuestStandingOf, unarchivedStandings } from "./questVisibility.ts";

/** The most errands one search returns, the newest quests' first: Quick open shows a short list, not a catalogue. */
const matchLimit = 20;

/**
 * Finds the errands of a Realm's open and done quests whose title holds the text, ignoring case (realm-workspaces, Quick open).
 * A quest's own thread is the quest, which the dashboard search already finds, so only its errands are returned here.
 */
export const searchErrands = Effect.fnUntraced(function* (realmId: RealmId, search: string) {
  const needle = search.trim().toLowerCase();
  if (needle === "") return [];
  const sql = yield* SqlClient.SqlClient;
  // instr, not LIKE, so % and _ in the search are plain text, as in the dashboard's search.
  const rows = yield* sql<ErrandMatch>`
    SELECT
      m.id AS missionId,
      t.id AS threadId,
      t.title AS title,
      m.title AS questTitle,
      t.state AS state,
      t.workspace_id AS outpostId,
      w.name AS outpostName
    FROM threads t
    JOIN missions m ON m.id = t.mission_id
    LEFT JOIN workspaces w ON w.id = t.workspace_id
    WHERE m.realm_id = ${realmId}
      AND ${isQuestKindOf(sql, "owner")}
      AND ${isQuestStandingOf(sql, unarchivedStandings)}
      AND t.id != m.top_thread_id
      AND ${isErrandShownOf(sql)}
      AND instr(lower(t.title), ${needle}) > 0
    ORDER BY m.last_activity_at DESC, t.id ASC
    LIMIT ${matchLimit}`;
  return rows;
});
