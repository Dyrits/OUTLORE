import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { fakeHarnessLayer, serviceLayer } from "../../src/index.ts";
import { advance, ask, endTurn, fakeUpdater, host, startRunningTurn } from "../fixtures/hostUpdate.ts";
import { temporary } from "../fixtures/service.ts";

// Updating a host from a paired device: the host arms an install and runs it once no turn is running (app-updates).

describe("updating the host from a paired device", () => {
  it.effect("reports the host's release and that the host cannot update when it has no updater", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater(
        { _tag: "Unsupported", reason: "Updates apply to the installed app." },
        { _tag: "Idle", note: null },
      );
      const read = yield* ask("ReadHostUpdate").pipe(Effect.provide(host(fake.layer)));
      expect(read).toEqual({
        release: "0.1.9-Prototype",
        runningTurnCount: 0,
        status: { _tag: "Unsupported", reason: "Updates apply to the installed app." },
      });
      const updated = yield* ask("UpdateHost").pipe(Effect.provide(host(fake.layer)));
      expect(updated).toMatchObject({ status: { _tag: "Unsupported" } });
      expect(fake.calls).toEqual({ checks: 0, installs: 0 });
    }),
  );

  it.effect("says it is unsupported by default, as a development run of the service is", () =>
    Effect.gen(function* () {
      const directory = temporary("outlore-host-update-");
      const layer = serviceLayer({
        filename: join(directory, "store.sqlite"),
        harness: fakeHarnessLayer("10 millis"),
        homeFolder: directory,
        scratchRoot: join(directory, "missions"),
      });
      const read = yield* ask("ReadHostUpdate").pipe(Effect.provide(layer));
      expect(read).toMatchObject({ release: "development", status: { _tag: "Unsupported" } });
    }),
  );

  it.effect("says how many turns are running, whether or not an update waits on them", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater({ _tag: "Ready", version: "0.1.10-Prototype" }, { _tag: "Idle", note: null });
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        yield* startRunningTurn("turn-b");
        expect(yield* ask("ReadHostUpdate")).toMatchObject({ runningTurnCount: 2, status: { _tag: "Ready" } });
        yield* endTurn("turn-a");
        expect(yield* ask("ReadHostUpdate")).toMatchObject({ runningTurnCount: 1 });
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("still says where the update stands when it cannot count the running turns", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater({ _tag: "Idle", note: null }, { _tag: "Ready", version: "0.1.10-Prototype" });
      yield* Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`ALTER TABLE turns RENAME TO turns_away`;
        const read = yield* ask("ReadHostUpdate").pipe(
          Effect.ensuring(Effect.orDie(sql`ALTER TABLE turns_away RENAME TO turns`)),
        );
        expect(read).toEqual({ release: "0.1.9-Prototype", status: { _tag: "Idle", note: null } });
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("checks, waits for running turns to finish, then installs once", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater({ _tag: "Idle", note: null }, { _tag: "Ready", version: "0.1.10-Prototype" });
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        yield* startRunningTurn("turn-b");
        const started = yield* ask("UpdateHost");
        expect(started).toMatchObject({ status: { _tag: "Checking" } });
        yield* advance(4);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({
          status: { _tag: "WaitingForTurns", runningCount: 2, version: "0.1.10-Prototype" },
        });
        yield* endTurn("turn-a");
        yield* advance(5);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({ status: { _tag: "WaitingForTurns", runningCount: 1 } });
        expect(fake.calls.installs).toBe(0);
        yield* endTurn("turn-b");
        yield* advance(5);
        expect(fake.calls.installs).toBe(1);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({
          status: { _tag: "Installing", version: "0.1.10-Prototype" },
        });
        yield* advance(30);
        expect(fake.calls.installs).toBe(1);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("installs at once when nothing is running, and asking again changes nothing", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater(
        { _tag: "Ready", version: "0.1.10-Prototype" },
        { _tag: "Ready", version: "0.1.10-Prototype" },
      );
      yield* Effect.gen(function* () {
        yield* ask("UpdateHost");
        yield* ask("UpdateHost");
        yield* advance(6);
        yield* ask("UpdateHost");
        yield* advance(6);
        expect(fake.calls.installs).toBe(1);
        // The one look made for the waiting download; asking again adds none.
        expect(fake.calls.checks).toBe(1);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("installs nothing when no newer release is found", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater({ _tag: "Idle", note: null }, { _tag: "Idle", note: "Outlore is up to date." });
      yield* Effect.gen(function* () {
        yield* ask("UpdateHost");
        yield* advance(10);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({
          status: { _tag: "Idle", note: "Outlore is up to date." },
        });
        expect(fake.calls.installs).toBe(0);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("reports a failed install and lets the owner try again", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater(
        { _tag: "Ready", version: "0.1.10-Prototype" },
        { _tag: "Ready", version: "0.1.10-Prototype" },
      );
      fake.installFailure.message = "Outlore cannot write its folder.";
      yield* Effect.gen(function* () {
        yield* ask("UpdateHost");
        yield* advance(6);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({
          status: { _tag: "Failed", message: "Outlore cannot write its folder." },
        });
        fake.installFailure.message = null;
        yield* ask("UpdateHost");
        yield* advance(6);
        expect(fake.calls.installs).toBe(2);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("reports a check that failed and installs nothing", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater({ _tag: "Idle", note: null }, { _tag: "Failed", message: "GitHub did not answer." });
      yield* Effect.gen(function* () {
        yield* ask("UpdateHost");
        yield* advance(10);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({
          status: { _tag: "Failed", message: "GitHub did not answer." },
        });
        expect(fake.calls.installs).toBe(0);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );
});

describe("forcing the update over running turns", () => {
  it.effect("installs once without waiting for the running turns", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater({ _tag: "Idle", note: null }, { _tag: "Ready", version: "0.1.10-Prototype" });
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        yield* startRunningTurn("turn-b");
        const started = yield* ask("ForceUpdateHost");
        expect(started).toMatchObject({ status: { _tag: "Checking" } });
        yield* advance(6);
        expect(fake.calls.installs).toBe(1);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({
          status: { _tag: "Installing", version: "0.1.10-Prototype" },
        });
        yield* advance(30);
        expect(fake.calls.installs).toBe(1);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("lifts the wait of an update that is already armed, and a plain ask still waits", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater(
        { _tag: "Ready", version: "0.1.10-Prototype" },
        { _tag: "Ready", version: "0.1.10-Prototype" },
      );
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        yield* ask("UpdateHost");
        yield* advance(6);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({ status: { _tag: "WaitingForTurns", runningCount: 1 } });
        yield* ask("UpdateHost");
        yield* advance(6);
        expect(fake.calls.installs).toBe(0);
        expect(yield* ask("ForceUpdateHost")).toMatchObject({ status: { _tag: "Installing" } });
        yield* advance(6);
        expect(fake.calls.installs).toBe(1);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("changes nothing when asked a second time, or once the install runs", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater(
        { _tag: "Ready", version: "0.1.10-Prototype" },
        { _tag: "Ready", version: "0.1.10-Prototype" },
      );
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        yield* ask("ForceUpdateHost");
        yield* ask("ForceUpdateHost");
        yield* advance(6);
        yield* ask("ForceUpdateHost");
        yield* ask("UpdateHost");
        yield* advance(6);
        expect(fake.calls.installs).toBe(1);
        // The one look made for the waiting download; asking again adds none.
        expect(fake.calls.checks).toBe(1);
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );

  it.effect("forces nothing when the host cannot update itself", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater(
        { _tag: "Unsupported", reason: "Updates apply to the installed app." },
        { _tag: "Idle", note: null },
      );
      const forced = yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        return yield* ask("ForceUpdateHost");
      }).pipe(Effect.provide(host(fake.layer)));
      expect(forced).toMatchObject({ status: { _tag: "Unsupported" } });
      expect(fake.calls).toEqual({ checks: 0, installs: 0 });
    }),
  );

  it.effect("forgets the force after a failed install: the next plain ask waits again", () =>
    Effect.gen(function* () {
      const fake = fakeUpdater(
        { _tag: "Ready", version: "0.1.10-Prototype" },
        { _tag: "Ready", version: "0.1.10-Prototype" },
      );
      fake.installFailure.message = "Outlore cannot write its folder.";
      yield* Effect.gen(function* () {
        yield* startRunningTurn("turn-a");
        yield* ask("ForceUpdateHost");
        yield* advance(6);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({ status: { _tag: "Failed" } });
        fake.installFailure.message = null;
        yield* ask("UpdateHost");
        yield* advance(6);
        expect(fake.calls.installs).toBe(1);
        expect(yield* ask("ReadHostUpdate")).toMatchObject({ status: { _tag: "WaitingForTurns", runningCount: 1 } });
      }).pipe(Effect.provide(host(fake.layer)));
    }),
  );
});
