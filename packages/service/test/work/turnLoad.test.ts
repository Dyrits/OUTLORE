import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { stopScope } from "../../src/work/budgets.ts";
import { recoverUnfinishedTurns } from "../../src/work/turnRecovery.ts";
import { repliesOf, restedQuest, token } from "../fixtures/companions.ts";
import { call, read, send, settle, withService } from "../fixtures/service.ts";

// What a turn takes with it, a Companion's answer among it, and what a turn that never counted gives back.

/** A quest whose next turn has been told of a Companion's answer. */
const toldQuest = Effect.gen(function* () {
  const quest = yield* restedQuest;
  yield* send(quest.threadId, `${token("gpt-5")} first`);
  yield* settle(quest.missionId, (detail) => repliesOf(detail, "gpt-5").length === 1);
  yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting");
  // The owner shares the side conversation with the quest's own Companion, which its next turn is then told of.
  const [asked] = (yield* read(quest.missionId)).messages.filter((message) => message.text.includes("first"));
  yield* call({ _tag: "ShareCompanionFrame", frameMessageId: asked?.id as never, threadId: quest.threadId });
  return quest;
});

const tellingOf = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<{ turnId: string | null }>`SELECT context_turn_id AS turnId FROM companion_exchanges`;
});

describe("what a turn was told of a Companion's answer", () => {
  it.live("is told again after a restart cut that turn off", () =>
    withService(
      Effect.gen(function* () {
        const quest = yield* toldQuest;
        const sql = yield* SqlClient.SqlClient;
        yield* send(quest.threadId, "next");
        yield* settle(
          quest.missionId,
          (detail) =>
            detail.thread.state === "Resting" &&
            detail.messages.some((message) => message.sender === "agent" && message.text.startsWith("Echo: next")),
        );
        expect((yield* tellingOf)[0]?.turnId).not.toBeNull();
        // The same turn as the service would find it after ending mid-turn.
        yield* sql`UPDATE turns SET status = 'running' WHERE id IN (SELECT context_turn_id FROM companion_exchanges)`;
        yield* recoverUnfinishedTurns;
        expect(yield* tellingOf).toEqual([{ turnId: null }]);
      }),
    ),
  );

  it.live("is told again when that turn fails", () =>
    withService(
      Effect.gen(function* () {
        const quest = yield* toldQuest;
        yield* send(quest.threadId, "fail claude boom");
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Failed");
        expect(yield* tellingOf).toEqual([{ turnId: null }]);
      }),
    ),
  );

  it.live("is told again when a budget cuts that turn short", () =>
    withService(
      Effect.gen(function* () {
        const quest = yield* toldQuest;
        const sql = yield* SqlClient.SqlClient;
        yield* send(quest.threadId, "wait 5000");
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Underway");
        expect((yield* tellingOf)[0]?.turnId).not.toBeNull();
        yield* sql.withTransaction(stopScope({ _tag: "Mission", id: quest.missionId }, quest.threadId));
        expect(yield* tellingOf).toEqual([{ turnId: null }]);
      }),
    ),
  );
});
