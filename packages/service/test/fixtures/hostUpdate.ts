import { join } from "node:path";
import type { UpdaterStatus } from "@outlore/contracts";
import { Effect, Layer, Ref } from "effect";
import { SqlClient } from "effect/sql";
import { TestClock } from "effect/testing";
import { fakeHarnessLayer, Service, serviceLayer } from "../../src/index.ts";
import { HostUpdater } from "../../src/update/index.ts";
import { temporary } from "./service.ts";

/** A stand-in for the desktop app's updater: its status is whatever the test sets, and it counts what it was asked. */
export const fakeUpdater = (initial: UpdaterStatus, afterCheck: UpdaterStatus) => {
  const status = Ref.makeUnsafe<UpdaterStatus>(initial);
  const calls = { checks: 0, installs: 0 };
  const installFailure: { message: string | null } = { message: null };
  const layer = Layer.succeed(HostUpdater, {
    check: Effect.gen(function* () {
      calls.checks++;
      yield* Ref.set(status, { _tag: "Checking" });
      yield* Effect.sleep("3 seconds");
      yield* Ref.set(status, afterCheck);
      return afterCheck;
    }),
    install: Effect.sync(() => {
      calls.installs++;
      return { failure: installFailure.message };
    }),
    state: Ref.get(status),
  });
  return { calls, installFailure, layer, status };
};

/** The service over a stand-in updater, with a store of its own. */
export const host = (updater: Layer.Layer<HostUpdater>) => {
  const directory = temporary("outlore-host-update-");
  return serviceLayer({
    filename: join(directory, "store.sqlite"),
    harness: fakeHarnessLayer("10 millis"),
    homeFolder: directory,
    hostUpdater: updater,
    release: "0.1.9-Prototype",
    scratchRoot: join(directory, "missions"),
  });
};

/** Moves the test clock on a second at a time, letting what woke run. */
export const advance = (seconds: number) =>
  Effect.gen(function* () {
    for (let second = 0; second < seconds; second++) {
      yield* TestClock.adjust("1 second");
      for (let index = 0; index < 20; index++) yield* Effect.yieldNow;
    }
  });

/** Sends one of a paired device's update requests. */
export const ask = (tag: "ReadHostUpdate" | "UpdateHost" | "ForceUpdateHost") =>
  Effect.gen(function* () {
    return yield* (yield* Service).handle({ _tag: tag });
  });

/** Writes a running turn on a quest, as a harness would while it works. */
export const startRunningTurn = (turnId: string) =>
  Effect.gen(function* () {
    const service = yield* Service;
    const quest = yield* service.handle({ _tag: "StartEmptyQuest", outpostId: null, requestId: `quest-${turnId}` });
    const sql = yield* SqlClient.SqlClient;
    yield* sql`INSERT INTO turns (id, thread_id, status, started_at) VALUES (${turnId}, ${quest.threadId}, 'running', 1)`;
  });

/** Ends a turn written as running. */
export const endTurn = (turnId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`UPDATE turns SET status = 'completed', ended_at = 2 WHERE id = ${turnId}`;
  });
