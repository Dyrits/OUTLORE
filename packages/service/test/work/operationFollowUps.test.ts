import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { changed, noFollowUps, unchanged } from "../../src/command/index.ts";
import { gatherWakes } from "../../src/command/recordedWakes.ts";
import { openThreadByAgent, reportResult, setMissionBudget, stopThread } from "../../src/work/index.ts";
import { isIdle } from "../fixtures/guildmaster.ts";
import { fixture, open, send, settle, start } from "../fixtures/service.ts";

const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

/** An isolated service, for operations that need missions and threads. */
const service = () => {
  const value = fixture();
  fixtures.push(value);
  return value.layer;
};

describe("returning an operation's follow-ups", () => {
  it.live("a reported result wakes the parent, and a top thread's wakes nothing", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const started = yield* start();
      yield* settle(started.missionId, isIdle);
      const child = yield* open(started.threadId);
      yield* settle(started.missionId, isIdle, child.threadId);
      const report = (threadId: string, result: string) =>
        gatherWakes(sql.withTransaction(reportResult(threadId, result, "Nothing to record")));
      const fromChild = yield* report(child.threadId, "Found it");
      expect(fromChild).toEqual(unchanged(changed(started.threadId), { threadsToWake: [started.threadId] }));
      const fromTop = yield* report(started.threadId, "Done");
      expect(fromTop).toEqual(unchanged(changed(null)));
    }).pipe(Effect.provide(service())),
  );

  it.live("a thread opened by an agent is woken, and a refused one changes nothing", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const started = yield* start();
      yield* settle(started.missionId, isIdle);
      const choice = { effort: null, harness: null, model: null };
      const openFor = (request: string) =>
        gatherWakes(sql.withTransaction(openThreadByAgent(started.threadId, request, null, choice)));
      const refused = yield* openFor(" ");
      expect(refused).toEqual(unchanged(unchanged({ _tag: "Refused", reason: "The request is empty." })));
      const { followUps: woken, value: opened } = yield* openFor("Look it up");
      expect(opened.value._tag).toBe("Opened");
      const threadId = opened.value._tag === "Opened" ? opened.value.threadId : null;
      expect(opened.followUps).toEqual({ ...noFollowUps, isChanged: true });
      expect(woken.threadsToWake).toEqual([threadId]);
    }).pipe(Effect.provide(service())),
  );

  it.live("stopping a thread cancels its turn and wakes its mission, and an unknown thread is left alone", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const started = yield* start();
      yield* settle(started.missionId, isIdle);
      const stopped = yield* sql.withTransaction(stopThread(started.threadId));
      expect(stopped).toEqual(
        changed(null, { missionsToWake: [started.missionId], turnsToCancel: [started.threadId] }),
      );
      expect(yield* sql.withTransaction(stopThread("no-such-thread"))).toEqual(unchanged(null));
    }).pipe(Effect.provide(service())),
  );

  it.live("a mission budget reached holds its threads, and the budget removed returns them to wake", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const started = yield* start();
      yield* settle(started.missionId, isIdle);
      yield* send(started.threadId, "spend 1000");
      yield* settle(started.missionId, (detail) => isIdle(detail) && detail.mission.budget.spent.tokens >= 1000);
      const reached = yield* sql.withTransaction(setMissionBudget(started.missionId, { cost: null, tokens: 1 }));
      expect(reached).toEqual(changed(null));
      const removed = yield* sql.withTransaction(setMissionBudget(started.missionId, { cost: null, tokens: null }));
      expect(removed).toEqual(changed(null, { threadsToWake: [started.threadId] }));
    }).pipe(Effect.provide(service())),
  );
});
