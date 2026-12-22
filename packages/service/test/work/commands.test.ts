import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import type { MissionDetail } from "@outlore/contracts";
import { Effect, Exit, Option } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { changed, makeCommands, noFollowUps, unchanged } from "../../src/command/index.ts";
import { RecordedWakes } from "../../src/command/recordedWakes.ts";
import { storeLayer } from "../../src/core/index.ts";
import { insertMessage } from "../../src/work/messaging.ts";
import { fixture, settle, start } from "../fixtures/service.ts";

const directories: Array<string> = [];
const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
  for (const value of fixtures.splice(0)) value.remove();
});

/** A bare store in a temporary folder, with no threads behind it. */
const bareStore = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-commands-"));
  directories.push(directory);
  return storeLayer(join(directory, "store.sqlite"));
};

/** An isolated service, for operations that need missions and threads. */
const service = () => {
  const value = fixture();
  fixtures.push(value);
  return value.layer;
};

/** A runner whose announcements, cancels, and wakes are recorded with whether the write was then committed. */
const recordingRunner = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const calls: Array<string> = [];
  const note = (call: string) =>
    Effect.gen(function* () {
      const isInTransaction = Option.isSome(yield* Effect.serviceOption(sql.transactionService));
      const [row] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM browsable_roots`.pipe(Effect.orDie);
      calls.push(`${call}: ${isInTransaction ? "inside" : "after"} the transaction, ${row?.count ?? 0} row(s)`);
    });
  const commands = makeCommands({
    publish: note("publish"),
    publishTopics: (topics) => note(`publish ${topics.join(" ")}`),
    removeScratch: (id) => note(`remove scratch ${id}`),
    sql,
    threads: {
      cancel: (ids) => note(`cancel ${ids.join(" ")}`),
      wake: (id) => note(`wake ${id}`),
      wakeMission: (id) => note(`wake mission ${id}`),
    },
    withdrawQuestions: (id) => note(`withdraw ${id}`),
  });
  return { calls, commands, sql };
});

const insertRoot = (sql: SqlClient.SqlClient) => sql`INSERT INTO browsable_roots (path, added_at) VALUES ('/a', 0)`;

const countRoots = (sql: SqlClient.SqlClient) =>
  sql<{ count: number }>`SELECT COUNT(*) AS count FROM browsable_roots`.pipe(Effect.map(([row]) => row?.count ?? 0));

describe("running a command", () => {
  it.effect("announces, cancels, then wakes threads and missions, all after the commit", () =>
    Effect.gen(function* () {
      const { calls, commands, sql } = yield* recordingRunner;
      const value = yield* commands.run(
        insertRoot(sql).pipe(
          Effect.as(
            changed("done", {
              missionsToRemoveScratch: ["deleted"],
              missionsToWake: ["m1", "m1"],
              threadsToWake: ["t1", "t2"],
              threadsToWithdraw: ["ended"],
              turnsToCancel: ["a", "b"],
            }),
          ),
        ),
      );
      expect(value).toBe("done");
      expect(calls).toEqual([
        "publish: after the transaction, 1 row(s)",
        "cancel a b: after the transaction, 1 row(s)",
        "withdraw ended: after the transaction, 1 row(s)",
        "remove scratch deleted: after the transaction, 1 row(s)",
        "wake t1: after the transaction, 1 row(s)",
        "wake t2: after the transaction, 1 row(s)",
        "wake mission m1: after the transaction, 1 row(s)",
      ]);
    }).pipe(Effect.provide(bareStore())),
  );

  it.effect("announces nothing for an operation that changed nothing the owner sees", () =>
    Effect.gen(function* () {
      const { calls, commands } = yield* recordingRunner;
      yield* commands.run(Effect.succeed(unchanged(null, { threadsToWake: ["t1"] })));
      expect(calls).toEqual(["wake t1: after the transaction, 0 row(s)"]);
    }).pipe(Effect.provide(bareStore())),
  );

  it.effect("announces, cancels, and wakes nothing when the operation fails, and keeps none of its writes", () =>
    Effect.gen(function* () {
      const { calls, commands, sql } = yield* recordingRunner;
      const failed = yield* commands
        .run(
          insertRoot(sql).pipe(
            Effect.andThen(Effect.fail("refused")),
            Effect.as(
              changed(null, {
                missionsToRemoveScratch: ["deleted"],
                missionsToWake: ["m1"],
                threadsToWake: ["t1"],
                turnsToCancel: ["a"],
              }),
            ),
          ),
        )
        .pipe(Effect.exit);
      expect(Exit.isFailure(failed)).toBe(true);
      expect(calls).toEqual([]);
      expect(yield* countRoots(sql)).toBe(0);
    }).pipe(Effect.provide(bareStore())),
  );

  it.effect("announces, cancels, and wakes nothing when the storage work itself fails", () =>
    Effect.gen(function* () {
      const { calls, commands, sql } = yield* recordingRunner;
      yield* insertRoot(sql);
      const failed = yield* commands
        .run(insertRoot(sql).pipe(Effect.as(changed(null, { threadsToWake: ["t1"] }))))
        .pipe(Effect.exit);
      expect(Exit.isFailure(failed)).toBe(true);
      expect(calls).toEqual([]);
      expect(yield* countRoots(sql)).toBe(1);
    }).pipe(Effect.provide(bareStore())),
  );

  it.effect("wakes a recorded thread ahead of the ones the operation returns, each once", () =>
    Effect.gen(function* () {
      const { calls, commands } = yield* recordingRunner;
      const record = Effect.gen(function* () {
        (yield* RecordedWakes).add("recorded");
      });
      yield* commands.run(record.pipe(Effect.as(unchanged(null, { threadsToWake: ["returned", "recorded"] }))));
      expect(calls).toEqual([
        "wake recorded: after the transaction, 0 row(s)",
        "wake returned: after the transaction, 0 row(s)",
      ]);
    }).pipe(Effect.provide(bareStore())),
  );

  it.effect("applies a self-committing operation's follow-ups in the same order", () =>
    Effect.gen(function* () {
      const { calls, commands } = yield* recordingRunner;
      yield* commands.apply({ ...noFollowUps, isChanged: true, threadsToWake: ["t1"], turnsToCancel: ["a"] });
      expect(calls).toEqual([
        "publish: after the transaction, 0 row(s)",
        "cancel a: after the transaction, 0 row(s)",
        "wake t1: after the transaction, 0 row(s)",
      ]);
    }).pipe(Effect.provide(bareStore())),
  );
});

const isIdle = (detail: MissionDetail) => detail.thread.state === "Resting";

describe("returning a command's follow-ups", () => {
  it.live("wakes only deliverable inbox inserts, after commit", () =>
    Effect.gen(function* () {
      const started = yield* start();
      yield* settle(started.missionId, isIdle);
      const { calls, commands, sql } = yield* recordingRunner;
      const rootCount = yield* countRoots(sql);
      const insert = (isConversationOnly: boolean) =>
        insertMessage({
          fromThreadId: null,
          isConversationOnly,
          isQueued: false,
          isResult: false,
          text: "A new message",
          threadId: started.threadId,
        }).pipe(Effect.as(changed(null)));

      yield* commands.run(insert(false).pipe(Effect.andThen(Effect.fail("rollback")))).pipe(Effect.exit);
      expect(calls).toEqual([]);
      yield* commands.run(insert(true));
      expect(calls).toEqual([`publish: after the transaction, ${rootCount} row(s)`]);
      calls.length = 0;
      yield* commands.run(insert(false));
      expect(calls).toEqual([
        `publish: after the transaction, ${rootCount} row(s)`,
        `wake ${started.threadId}: after the transaction, ${rootCount} row(s)`,
      ]);
    }).pipe(Effect.provide(service())),
  );
});
