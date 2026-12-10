import { Context, Effect } from "effect";

// A message that waits for delivery wakes its thread once the transaction that records it commits. Recording it notes
// the wake here, so no caller carries it back to whatever commits. Recording a message outside a command or
// `gatherWakes` does not type-check, so no wake can be forgotten.

/** The threads the running transaction has recorded a message for. */
export class RecordedWakes extends Context.Service<RecordedWakes, Set<string>>()("outlore/RecordedWakes") {}

/**
 * Runs an operation that records messages and answers its value with the threads those messages wake. An operation that
 * fails answers none, so a savepoint it ran in takes its wakes with it. Commands do this themselves.
 */
export const gatherWakes = <A, E, R>(operation: Effect.Effect<A, E, R>) =>
  Effect.suspend(() => {
    const wakes = new Set<string>();
    return operation.pipe(
      Effect.provideService(RecordedWakes, wakes),
      Effect.map((value) => ({ threadsToWake: [...wakes] as ReadonlyArray<string>, value })),
    );
  });
