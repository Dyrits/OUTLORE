import { Context, Effect } from "effect";
import { unchanged } from "./followUps.ts";

// A message that waits for delivery wakes its thread once the transaction that records it commits. Recording it notes
// the wake here: a command wakes what was noted, so its operations carry none of it back. Recording a message outside a
// command or `gatherWakes` does not type-check.

/** The threads the running transaction has recorded a message for. */
export class RecordedWakes extends Context.Service<RecordedWakes, Set<string>>()("outlore/RecordedWakes") {}

/** Runs an operation that records messages and answers its value with their wakes as follow-ups. */
// An operation that fails answers none, so a savepoint it ran in takes its wakes with it. Commands gather their own; a
// caller of this passes the follow-ups on, as for any nested operation.
export const gatherWakes = <A, E, R>(operation: Effect.Effect<A, E, R>) =>
  Effect.suspend(() => {
    const wakes = new Set<string>();
    return operation.pipe(
      Effect.provideService(RecordedWakes, wakes),
      Effect.map((value) => unchanged(value, { threadsToWake: [...wakes] })),
    );
  });
