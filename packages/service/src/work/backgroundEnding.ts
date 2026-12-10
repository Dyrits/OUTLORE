import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { writeAbandonment } from "./backgroundAbandonment.ts";
import { answerRequests } from "./questAnswers.ts";
import { isNotArchivedErrandOf } from "./questVisibility.ts";
import { relaxAfterBackground } from "./relaxation.ts";
import { readThreadKind } from "./threadKind.ts";

// What happens when a thread's background work ends (Task 41). The registry itself is in backgroundWork.ts, and
// abandoning a halted thread's work is in backgroundAbandonment.ts.

/** Re-checks open quest answers when background work finishes normally on a quest or reported errand. */
const answerQuestAfterBackground = Effect.fnUntraced(function* (
  threadId: string,
  hasBackgroundWork: ((id: string) => boolean) | null,
) {
  const kind = yield* readThreadKind(threadId);
  if (kind !== "quest" && kind !== "errand") return;
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ isAside: number; missionId: string; reportedTurnId: string | null }>`
    SELECT is_aside AS isAside, mission_id AS missionId, reported_turn_id AS reportedTurnId
    FROM threads WHERE id = ${threadId}`;
  if (row === undefined || row.isAside === 1) return;
  if (kind === "errand" && row.reportedTurnId === null) return;
  let hasMissionBackground = hasBackgroundWork?.(threadId) === true;
  if (!hasMissionBackground && hasBackgroundWork !== null) {
    const missionThreads = yield* sql<{ id: string }>`
      SELECT id FROM threads WHERE mission_id = ${row.missionId} AND is_aside = 0 AND ${isNotArchivedErrandOf(sql, "threads")}`;
    hasMissionBackground = missionThreads.some((thread) => hasBackgroundWork(thread.id));
  }
  yield* answerRequests(row.missionId, hasMissionBackground);
});

/** Writes the abandonment notice when needed, relaxes a Waiting thread, and re-checks open quest answers on clean completion. */
export const finishBackgroundWork = Effect.fnUntraced(function* (
  threadId: string,
  now: number,
  isAbandoned: boolean,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  if (isAbandoned) return yield* writeAbandonment(threadId, now, hasBackgroundWork);
  yield* relaxAfterBackground(threadId, hasBackgroundWork);
  yield* answerQuestAfterBackground(threadId, hasBackgroundWork);
});
