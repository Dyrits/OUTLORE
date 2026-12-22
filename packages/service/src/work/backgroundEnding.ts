import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { writeAbandonment } from "./backgroundAbandonment.ts";
import { relaxAfterBackground } from "./relaxation.ts";
import { answerAfterWork } from "./reportAbove.ts";
import { readThreadKind } from "./threadKind.ts";

// What happens when a thread's background work ends (Task 41). The registry itself is in backgroundWork.ts, and
// abandoning a halted thread's work is in backgroundAbandonment.ts.

/** Writes the abandonment notice when needed, relaxes a Waiting thread, and re-checks open quest answers on clean completion. */
export const finishBackgroundWork = Effect.fnUntraced(function* (
  threadId: string,
  now: number,
  isAbandoned: boolean,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  if (isAbandoned) return yield* writeAbandonment(threadId, now, hasBackgroundWork);
  yield* relaxAfterBackground(threadId, hasBackgroundWork);
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{
    missionId: string;
  }>`SELECT mission_id AS missionId FROM threads WHERE id = ${threadId}`;
  if (thread !== undefined)
    yield* answerAfterWork(threadId, thread.missionId, yield* readThreadKind(threadId), hasBackgroundWork);
});
