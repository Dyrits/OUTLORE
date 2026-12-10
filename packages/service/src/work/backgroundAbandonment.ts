import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { Harness, newId } from "../core/index.ts";
import { BackgroundWork, PendingBackgroundAbandonment } from "./backgroundWork.ts";
import { relaxAfterBackground } from "./relaxation.ts";

// How a halted thread's background work is abandoned (Task 41): what the lifecycle calls. It answers no quest, so it
// stays clear of the answers' own path back to the lifecycle; work that ends by itself is in backgroundEnding.ts.

/** Exact notice written to a thread when its running background work is abandoned (Task 41). */
export const backgroundAbandonedNotice = "Background work was abandoned.";

/** Writes the abandonment notice on the thread and relaxes it, when it was Waiting on that work alone. */
export const writeAbandonment = Effect.fnUntraced(function* (
  threadId: string,
  now: number,
  hasBackgroundWork: ((id: string) => boolean) | null,
) {
  const sql = yield* SqlClient.SqlClient;
  const id = yield* newId;
  yield* sql`INSERT INTO handovers (id, thread_id, text, at) VALUES (${id}, ${threadId}, ${backgroundAbandonedNotice}, ${now})`;
  yield* relaxAfterBackground(threadId, hasBackgroundWork);
});

/**
 * A halted thread's background work is abandoned: its abandonment line is written in the transaction, and its harness
 * process retirement and registry clearing run once the transaction commits (or immediately when run outside a command).
 * Nothing happens for a thread with no registered work. Callers run it in a transaction.
 */
export const abandonBackgroundWork = Effect.fnUntraced(function* (threadId: string, now: number) {
  const registry = yield* Effect.serviceOption(BackgroundWork);
  if (registry._tag === "None" || !registry.value.has(threadId)) return;
  const pending = yield* Effect.serviceOption(PendingBackgroundAbandonment);
  if (pending._tag === "Some") {
    if (pending.value.has(threadId)) return;
    pending.value.add(threadId);
    const hasRemaining = (id: string) => !pending.value.has(id) && registry.value.has(id);
    yield* writeAbandonment(threadId, now, hasRemaining);
    return;
  }
  // Direct call outside Commands.run: retire the process first so late reports cannot restore the cleared work.
  const harness = yield* Effect.serviceOption(Harness);
  if (harness._tag === "Some") harness.value.retireBackgroundWork?.(threadId);
  if (registry.value.clear(threadId)) yield* writeAbandonment(threadId, now, registry.value.has);
});
