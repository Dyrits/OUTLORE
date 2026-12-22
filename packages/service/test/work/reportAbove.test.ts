import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { redirectErrandChoices } from "../../src/work/errandQuestions.ts";
import { answerAfterWork, reportFailure } from "../../src/work/reportAbove.ts";
import { open, settle, startMission, withService } from "../fixtures/service.ts";

// The rules for what the thread above learns, one stored condition at a time.

const isResting = (detail: { thread: { state: string } }) => detail.thread.state === "Resting";

const questWithErrand = Effect.gen(function* () {
  const quest = yield* startMission({ realmId: defaultRealmId, text: "Plan the work" });
  yield* settle(quest.missionId, isResting);
  const errand = yield* open(quest.threadId, "Hello");
  yield* settle(quest.missionId, isResting, errand.threadId);
  yield* settle(quest.missionId, isResting);
  return { errand, quest };
});

const countIn = (threadId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM messages WHERE thread_id = ${threadId}`;
    return row?.count ?? 0;
  });

describe("an errand's news reaching its parent", () => {
  it.live("is kept from a parent that can no longer take it", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { errand, quest } = yield* questWithErrand;
        const isFailureTold = Effect.gen(function* () {
          const before = yield* countIn(quest.threadId);
          yield* reportFailure(errand.threadId, quest.missionId, "a later turn");
          return (yield* countIn(quest.threadId)) > before;
        });
        const isQuestionSent = redirectErrandChoices(errand.threadId, []).pipe(
          Effect.map((redirected) => redirected.value._tag === "Redirected"),
        );

        yield* sql`UPDATE threads SET state = 'Failed' WHERE id = ${quest.threadId}`;
        expect(yield* isFailureTold).toBe(false);
        yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${quest.threadId}`;

        yield* sql`UPDATE threads SET archived_at = 1 WHERE id = ${quest.threadId}`;
        expect(yield* isFailureTold).toBe(false);
        expect(yield* isQuestionSent).toBe(false);
        yield* sql`UPDATE threads SET archived_at = NULL WHERE id = ${quest.threadId}`;

        yield* sql`UPDATE threads SET archived_at = 1 WHERE id = ${errand.threadId}`;
        expect(yield* isFailureTold).toBe(false);
        yield* sql`UPDATE threads SET archived_at = NULL WHERE id = ${errand.threadId}`;

        yield* sql`UPDATE missions SET ending = 'Fulfilled' WHERE id = ${quest.missionId}`;
        expect(yield* isFailureTold).toBe(false);
        expect(yield* isQuestionSent).toBe(false);
        yield* sql`UPDATE missions SET ending = NULL WHERE id = ${quest.missionId}`;

        expect(yield* isFailureTold).toBe(true);
      }),
    ),
  );
});

describe("a channel's answer after a quest's work", () => {
  it.live("waits while any thread of the quest still has background work", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { errand, quest } = yield* questWithErrand;
        const channel = yield* sql<{ threadId: string }>`SELECT top.id AS threadId FROM missions m
          JOIN threads top ON top.id = m.top_thread_id WHERE m.chronicler_channel IS NOT NULL`;
        const channelThreadId = channel[0]?.threadId ?? "";
        yield* sql`UPDATE quest_requests SET answered_message_id = NULL`;
        const before = yield* countIn(channelThreadId);

        yield* answerAfterWork(quest.threadId, quest.missionId, "quest", (id) => id === errand.threadId);
        expect(yield* countIn(channelThreadId)).toBe(before);

        yield* answerAfterWork(quest.threadId, quest.missionId, "quest", () => false);
        expect(yield* countIn(channelThreadId)).toBeGreaterThan(before);
      }),
    ),
  );
});
