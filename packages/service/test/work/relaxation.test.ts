import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { endTurn, relaxAfterBackground } from "../../src/work/lifecycle.ts";
import type { MainTurnScope } from "../../src/work/turnScopes.ts";
import { open, settle, startMission, withService } from "../fixtures/service.ts";

// Task 41: background work beneath a quest keeps it Waiting, and the quest relaxes once that work ends (30-04, 30-05).

/** A quest with one errand, both resting after their first turns. */
const startQuestWithErrand = Effect.gen(function* () {
  const started = yield* startMission({ text: "Hello" });
  yield* settle(started.missionId, (detail) => detail.thread.state === "Resting" && detail.messages.length >= 2);
  const errand = yield* open(started.threadId, "Hello");
  yield* settle(
    started.missionId,
    (detail) =>
      detail.thread.state === "Resting" &&
      detail.threads.find((thread) => thread.id === errand.threadId)?.state === "Resting",
  );
  return { errandId: errand.threadId, questId: started.threadId };
});

const stateOf = (threadId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ state: string }>`SELECT state FROM threads WHERE id = ${threadId}`;
    return row?.state ?? null;
  });

/** A thread's main turn as `endTurn` reads it: only its thread and turn identifiers. */
const mainTurnOf = (threadId: string, turnId: string) =>
  ({ kind: "main", threadId, turn: { turnId } }) as unknown as MainTurnScope;

describe("relaxing a quest around background work", () => {
  it.live("keeps the quest Waiting while an errand that reported still runs background work", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { errandId, questId } = yield* startQuestWithErrand;
        // The errand reports in this turn while a background command it started keeps running.
        yield* sql`UPDATE threads SET state = 'Waiting' WHERE id = ${questId}`;
        yield* sql`UPDATE threads SET state = 'Underway', reported_turn_id = 'reporting' WHERE id = ${errandId}`;
        const hasWork = (id: string) => id === errandId;
        yield* endTurn(mainTurnOf(errandId, "reporting"), null, true, hasWork);
        expect(yield* stateOf(errandId)).toBe("Fulfilled");
        expect(yield* stateOf(questId)).toBe("Waiting");
      }),
    ),
  );

  it.live("ends the quest's own turn Waiting while a Fulfilled errand beneath it runs background work", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { errandId, questId } = yield* startQuestWithErrand;
        yield* sql`UPDATE threads SET state = 'Fulfilled' WHERE id = ${errandId}`;
        yield* sql`UPDATE threads SET state = 'Underway' WHERE id = ${questId}`;
        yield* endTurn(mainTurnOf(questId, "quest-turn"), null, false, (id) => id === errandId);
        expect(yield* stateOf(questId)).toBe("Waiting");
      }),
    ),
  );

  it.live("relaxes the quest once the last background task of its Fulfilled errand ends", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { errandId, questId } = yield* startQuestWithErrand;
        yield* sql`UPDATE threads SET state = 'Waiting' WHERE id = ${questId}`;
        yield* sql`UPDATE threads SET state = 'Fulfilled' WHERE id = ${errandId}`;
        yield* relaxAfterBackground(errandId, () => false);
        expect(yield* stateOf(errandId)).toBe("Fulfilled");
        expect(yield* stateOf(questId)).toBe("Resting");
      }),
    ),
  );

  it.live("leaves a thread Waiting when new background work registered before the late finish ran", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { questId } = yield* startQuestWithErrand;
        yield* sql`UPDATE threads SET state = 'Waiting' WHERE id = ${questId}`;
        yield* relaxAfterBackground(questId, (id) => id === questId);
        expect(yield* stateOf(questId)).toBe("Waiting");
      }),
    ),
  );
});
