import { describe, expect, it } from "@effect/vitest";
import type { ConnectorChoiceLevel } from "@outlore/contracts";
import { Effect } from "effect";
import type { ConnectorBackend } from "../../src/connectors/backend.ts";
import { failureOf, fakeBackendsLayer } from "../fixtures/connectorBackend.ts";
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
          const realmId = done.mission.workspaceId;
          if (realmId === null) throw new Error("Expected a quest in a realm");
          const realm = { _tag: "Realm", realmId } as const;
          const quest = { _tag: "Quest", missionId: started.missionId } as const;
          expect(done.handovers.map((line) => line.text)).toEqual([
            "Calendar could not list its tools, so this turn goes on without it.",
          ]);
          const expected = {
            needs: "Calendar could not list its tools. Check its connection or sign in again.",
            state: "NeedsConnecting",
          };
          expect(yield* cardOf()).toMatchObject(expected);
          for (const level of [{ _tag: "Borderlands" } as const, realm, quest])
            expect(yield* choiceAt(level), level._tag).toMatchObject({ state: "NeedsConnecting" });
          expect(JSON.stringify(done)).not.toContain("UPSTREAM");

          state.failure = null;
          yield* send(started.threadId, "Again");
          yield* untilReplies(started.missionId, 2);
          expect(yield* cardOf()).toMatchObject({ needs: null, state: "Ready" });
          for (const level of [{ _tag: "Borderlands" } as const, realm, quest])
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
        expect(yield* choiceAt({ _tag: "Borderlands" })).toMatchObject({ state: "NeedsConnecting" });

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
});
