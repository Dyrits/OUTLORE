import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { BackgroundWork } from "../command/index.ts";
import { isAtWorkOf } from "../quests/index.ts";

// When a Waiting thread returns to Resting: nothing at work beneath it, and no background command running on its own
// process or on a process beneath it, a Fulfilled errand's included (realm-workspaces, Task 41). Part of the thread
// lifecycle, which re-exports it (lifecycle.ts).

/** Whether a thread has background work running, as the caller says or the service's registry knows; null for neither. */
const backgroundCheckOf = Effect.fnUntraced(function* (hasBackgroundWork: ((id: string) => boolean) | null) {
  if (hasBackgroundWork !== null) return hasBackgroundWork;
  const registry = yield* Effect.serviceOption(BackgroundWork);
  return registry._tag === "Some" ? registry.value.has : null;
});

/** Whether any thread beneath the given one, at any depth, has background work running on its process. */
export const hasWorkBeneath = Effect.fnUntraced(function* (
  threadId: string,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  const hasWork = yield* backgroundCheckOf(hasBackgroundWork);
  if (hasWork === null) return false;
  const sql = yield* SqlClient.SqlClient;
  const beneath = yield* sql<{ id: string }>`
    WITH RECURSIVE beneath(id) AS (
      SELECT id FROM threads WHERE parent_id = ${threadId}
      UNION ALL SELECT t.id FROM threads t JOIN beneath b ON t.parent_id = b.id)
    SELECT id FROM beneath`;
  return beneath.some((row) => hasWork(row.id));
});

/**
 * Parents left Waiting with nothing active beneath them become Resting, up the tree from the given thread.
 * Callers run it in a transaction.
 */
export const relaxAncestors = Effect.fnUntraced(function* (
  threadId: string,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  // Every caller relaxes the same way: a quest with background work running on its process, or beneath it, stays Waiting.
  const hasWork = yield* backgroundCheckOf(hasBackgroundWork);
  let current: string | null = threadId;
  while (current !== null) {
    const [row]: ReadonlyArray<{ parentId: string | null }> = yield* sql<{
      parentId: string | null;
    }>`SELECT parent_id AS parentId FROM threads WHERE id = ${current}`;
    const parentId: string | null = row?.parentId ?? null;
    if (parentId === null) return;
    if (hasWork?.(parentId) === true) return;
    const [parent] = yield* sql<{ state: string; active: number }>`
        SELECT state, (SELECT COUNT(*) FROM threads c WHERE c.parent_id = ${parentId}
          AND ${isAtWorkOf(sql, "c")}) AS active
        FROM threads WHERE id = ${parentId}`;
    if (parent?.state !== "Waiting" || parent.active > 0) return;
    if (yield* hasWorkBeneath(parentId, hasWork)) return;
    yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${parentId}`;
    current = parentId;
  }
});

/**
 * After a thread's last background task ends with no turn running: a Waiting thread returns to Resting unless a thread
 * beneath it is still at work, and its parents relax, which a Fulfilled errand's work kept Waiting (Task 41). A thread
 * whose process registered new work meanwhile is left as it is.
 */
export const relaxAfterBackground = Effect.fnUntraced(function* (
  threadId: string,
  hasBackgroundWork: ((id: string) => boolean) | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  const hasWork = yield* backgroundCheckOf(hasBackgroundWork);
  // The registry is updated before this runs in its own transaction: a newer task means the thread is busy again.
  if (hasWork?.(threadId) === true) return;
  const [row] = yield* sql<{ state: string; active: number }>`
    SELECT state, (SELECT COUNT(*) FROM threads c WHERE c.parent_id = ${threadId}
      AND ${isAtWorkOf(sql, "c")}) AS active
    FROM threads WHERE id = ${threadId}`;
  if (row?.state === "Waiting") {
    if (row.active > 0 || (yield* hasWorkBeneath(threadId, hasWork))) return;
    yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${threadId}`;
  }
  yield* relaxAncestors(threadId, hasWork);
});
