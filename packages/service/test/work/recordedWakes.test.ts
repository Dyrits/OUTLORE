import { describe, expect, it } from "@effect/vitest";
import { Effect, Exit } from "effect";
import { gatherWakes, RecordedWakes } from "../../src/work/recordedWakes.ts";

const record = (threadId: string) =>
  Effect.gen(function* () {
    (yield* RecordedWakes).add(threadId);
  });

describe("gathering the wakes an operation records", () => {
  it.effect("answers each thread once, in the order its first message was recorded", () =>
    Effect.gen(function* () {
      const operation = record("t2").pipe(
        Effect.andThen(record("t1")),
        Effect.andThen(record("t2")),
        Effect.as("done"),
      );
      expect(yield* gatherWakes(operation)).toEqual({ threadsToWake: ["t2", "t1"], value: "done" });
    }),
  );

  it.effect("keeps a failed operation's wakes from the operation around it", () =>
    Effect.gen(function* () {
      // As a scheduled Ritual that fails to start does: its own savepoint rolls back, and the sweep carries on.
      const operation = Effect.gen(function* () {
        const failed = yield* Effect.exit(gatherWakes(record("rolled-back").pipe(Effect.andThen(Effect.fail("no")))));
        yield* record("kept");
        return Exit.isFailure(failed);
      });
      expect(yield* gatherWakes(operation)).toEqual({ threadsToWake: ["kept"], value: true });
    }),
  );
});
