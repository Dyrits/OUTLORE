import { describe, expect, it } from "@effect/vitest";
import { type ConnectorChoiceLevel, defaultRealmId } from "@outlore/contracts";
import { Effect, Fiber } from "effect";
import type { BackendTool, ConnectorBackend } from "../../src/connectors/backend.ts";
import { Connectors } from "../../src/connectors/index.ts";
import { failureOf, fakeBackendsLayer, testSecret } from "../fixtures/connectorBackend.ts";
import { install, inWorld, untilIdle, untilReplies } from "../fixtures/connectorWorld.ts";
import { call, send, startMission } from "../fixtures/service.ts";
import { folderIn } from "../work/guildmasterHelpers.ts";

/** A calendar server whose listing fails with a class until the test says it works. */
const flakyCalendar = () => {
  const state: { failure: "Disconnected" | "Failed" | "Unreachable" | null } = { failure: "Failed" };
  const backend: ConnectorBackend = {
    call: () => Effect.fail(failureOf("Failed")),
    close: Effect.void,
    listTools: () =>
      state.failure === null
        ? Effect.succeed([{ description: "Lists events.", inputSchema: { type: "object" }, name: "list-events" }])
        : Effect.fail(failureOf(state.failure)),
  };
  return { backend, state };
};

const listedTools: ReadonlyArray<BackendTool> = [
  { description: "Lists events.", inputSchema: { type: "object" }, name: "list-events" },
];

/**
 * A server whose listings, once gated, each wait for the test to release them and are answered in the order given:
 * the way overlapping refreshes are made deterministic. Before that it lists fine.
 */
const gatedCalendar = (answers: ReadonlyArray<"Disconnected" | "Failed" | "Listed">) => {
  const run = { entered: 0, isGated: false, released: new Set<number>() };
  const backend: ConnectorBackend = {
    call: () => Effect.fail(failureOf("Failed")),
    close: Effect.void,
    listTools: () => {
      if (!run.isGated) return Effect.succeed(listedTools);
      const mine = ++run.entered;
      return Effect.gen(function* () {
        while (!run.released.has(mine)) yield* Effect.sleep("5 millis");
        const answer = answers[mine - 1];
        if (answer === "Failed" || answer === "Disconnected") return yield* Effect.fail(failureOf(answer));
        return listedTools;
      });
    },
  };
  return { backend, run };
};

const until = (isMet: () => boolean) =>
  Effect.gen(function* () {
    while (!isMet()) yield* Effect.sleep("5 millis");
  });

const cardOf = () =>
  call({ _tag: "ListConnectors" }).pipe(Effect.map((cards) => cards.find((card) => card.id === "calendar")));
const choiceAt = (level: ConnectorChoiceLevel) =>
  call({ _tag: "ReadConnectorChoices", level }).pipe(
    Effect.map((cards) => cards.find((card) => card.connectorId === "calendar")),
  );

describe("a connector whose tool listing fails with the class Failed", () => {
  it.live(
    "warns the thread, shows Needs connecting in the Charter and the panels, and clears once a listing succeeds",
    () => {
      const { backend, state } = flakyCalendar();
      return inWorld({ backends: fakeBackendsLayer({ calendar: backend }) }, (world) =>
        Effect.gen(function* () {
          yield* install("calendar");
          const started = yield* startMission({ text: "Hello", workspacePath: folderIn(world.directory, "alpha") });
          const done = yield* untilIdle(started.missionId);
          const outpostId = done.mission.workspaceId;
          if (outpostId === null) throw new Error("Expected a quest in an outpost");
          const outpost = { _tag: "Outpost", outpostId } as const;
          const quest = { _tag: "Quest", missionId: started.missionId } as const;
          expect(done.handovers.map((line) => line.text)).toEqual([
            "Calendar could not list its tools, so this turn goes on without it.",
          ]);
          const expected = {
            needs: "Calendar could not list its tools. Check its connection or sign in again.",
            state: "NeedsConnecting",
          };
          expect(yield* cardOf()).toMatchObject(expected);
          for (const level of [{ _tag: "Borderlands", realmId: defaultRealmId } as const, outpost, quest])
            expect(yield* choiceAt(level), level._tag).toMatchObject({ state: "NeedsConnecting" });
          expect(JSON.stringify(done)).not.toContain("UPSTREAM");

          state.failure = null;
          yield* send(started.threadId, "Again");
          yield* untilReplies(started.missionId, 2);
          expect(yield* cardOf()).toMatchObject({ needs: null, state: "Ready" });
          for (const level of [{ _tag: "Borderlands", realmId: defaultRealmId } as const, outpost, quest])
            expect(yield* choiceAt(level), level._tag).toMatchObject({ state: "Ready" });
        }),
      );
    },
  );

  it.live("keeps Needs connecting through an unreachable listing, until a listing succeeds", () => {
    const { backend, state } = flakyCalendar();
    return inWorld({ backends: fakeBackendsLayer({ calendar: backend }) }, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const started = yield* startMission({ text: "Hello" });
        yield* untilIdle(started.missionId);
        expect(yield* cardOf()).toMatchObject({ state: "NeedsConnecting" });

        state.failure = "Unreachable";
        yield* send(started.threadId, "Again");
        yield* untilReplies(started.missionId, 2);
        expect(yield* cardOf()).toMatchObject({ state: "NeedsConnecting" });
        expect(yield* choiceAt({ _tag: "Borderlands", realmId: defaultRealmId })).toMatchObject({
          state: "NeedsConnecting",
        });

        state.failure = null;
        yield* send(started.threadId, "Once more");
        yield* untilReplies(started.missionId, 3);
        expect(yield* cardOf()).toMatchObject({ needs: null, state: "Ready" });
      }),
    );
  });

  it.live("leaves an unreachable listing Ready, as before", () => {
    const { backend, state } = flakyCalendar();
    state.failure = "Unreachable";
    return inWorld({ backends: fakeBackendsLayer({ calendar: backend }) }, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const started = yield* startMission({ text: "Hello" });
        const done = yield* untilIdle(started.missionId);
        expect(done.handovers.map((line) => line.text)).toEqual([
          "Calendar could not be reached, so this turn goes on without it.",
        ]);
        expect(yield* cardOf()).toMatchObject({ needs: null, state: "Ready" });
      }),
    );
  });

  it.live("ignores the answer of a listing that a removal replaced, so a reinstalled connector keeps its state", () => {
    // A refresh is under way when the connector is removed and installed again under the same id. Its answer, a
    // refusal, is about the connector that was removed: it must not mark the new one Needs connecting.
    const { backend, run } = gatedCalendar(["Disconnected", "Listed"]);
    return inWorld({ backends: fakeBackendsLayer({ calendar: backend }) }, (world) =>
      Effect.gen(function* () {
        const connectors = yield* Connectors;
        yield* install("calendar");
        run.isGated = true;
        const stale = yield* Effect.forkChild(connectors.refresh("calendar"));
        yield* until(() => run.entered === 1);

        yield* call({ _tag: "RemoveConnector", connectorId: "calendar" });
        world.vault.put("calendar", "API key", testSecret);
        run.released.add(2);
        yield* install("calendar");
        expect(yield* cardOf()).toMatchObject({ needs: null, state: "Ready" });

        run.released.add(1);
        yield* Fiber.join(stale);
        expect(yield* cardOf()).toMatchObject({ needs: null, state: "Ready" });
      }),
    );
  });
});
