import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { advance, ask, endTurn, fakeUpdater, host, startRunningTurn } from "../fixtures/hostUpdate.ts";

// A host that already holds a download looks for a newer release before it installs (app-updates).

const waitingWithNewerPublished = () =>
  fakeUpdater({ _tag: "Ready", version: "0.1.10-Prototype" }, { _tag: "Ready", version: "0.1.11-Prototype" });

describe("updating a host that already holds a download", () => {
  it.effect("announces nothing as waiting or installing while it looks for a newer release", () =>
    Effect.gen(function* () {
      const fake = waitingWithNewerPublished();
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        expect(yield* ask("UpdateHost")).toMatchObject({ status: { _tag: "Checking" } });
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("installs the newer release its look ends with", () =>
    Effect.gen(function* () {
      const fake = waitingWithNewerPublished();
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        yield* ask("UpdateHost");
        yield* advance(4);
        expect(fake.calls.checks).toBe(1);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({
          status: { _tag: "WaitingForTurns", version: "0.1.11-Prototype" },
        });
        yield* endTurn("turn-a");
        yield* advance(3);
        expect(fake.calls.installs).toBe(1);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );
});
