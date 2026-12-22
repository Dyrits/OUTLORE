import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { isRitualQuest, isRitualTopThread } from "../../src/quests/index.ts";
import { emptyQuestCondition } from "../../src/work/emptyQuest.ts";
import { recordQuestRequest } from "../../src/work/questRequestsStore.ts";
import { readThreadKind } from "../../src/work/threadKind.ts";
import { create, run, runErrandOf, withService } from "../fixtures/rituals.ts";
import { open, settle, startMission } from "../fixtures/service.ts";

// Which quests and threads are a Ritual's, asked once here for every query that leaves them out or treats them apart.

const isEmptyQuest = (missionId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql`SELECT m.id FROM missions m
      WHERE m.id = ${missionId} AND ${sql.literal(emptyQuestCondition("m.id"))}`;
    return rows.length > 0;
  });

describe("a Ritual's quest", () => {
  it.live("is told from an ordinary quest, with its own conversation and its runs", () =>
    withService(
      Effect.gen(function* () {
        const ritual = yield* create(
          `call report_result ${JSON.stringify({ journal: "nothing to record", result: "Done" })}`,
        );
        const { ritualId: _, missionId, threadId } = ritual;
        expect(yield* isRitualQuest(missionId)).toBe(true);
        expect(yield* isRitualTopThread(threadId)).toBe(true);
        // Never run, it holds no message, and is still not one to delete as empty.
        expect(yield* isEmptyQuest(missionId)).toBe(false);

        yield* run(ritual);
        const ran = yield* settle(missionId, (detail) => runErrandOf(detail)?.state === "Fulfilled");
        const errand = runErrandOf(ran);
        if (errand === null) return yield* Effect.die("The Ritual has no run.");
        expect(yield* readThreadKind(errand.id)).toBe("ritualRun");
        expect(yield* isRitualTopThread(errand.id)).toBe(false);
        // What a run reports stays in the Ritual's history and wakes no one, and the history owes no channel an answer.
        const sql = yield* SqlClient.SqlClient;
        expect(yield* sql`SELECT id FROM turns WHERE thread_id = ${threadId}`).toEqual([]);
        for (const message of ran.messages) yield* recordQuestRequest(message.id, missionId, threadId);
        expect(yield* sql`SELECT message_id FROM quest_requests WHERE mission_id = ${missionId}`).toEqual([]);
        // Only the errands directly beneath the Ritual are its runs.
        yield* run(ritual);
        const again = yield* settle(missionId, (detail) => runErrandOf(detail)?.id !== errand.id);
        const second = runErrandOf(again);
        if (second === null) return yield* Effect.die("The Ritual has no second run.");
        yield* sql`UPDATE threads SET parent_id = ${errand.id} WHERE id = ${second.id}`;
        expect(yield* readThreadKind(second.id)).toBe("errand");

        const quest = yield* startMission({ text: "Hello" });
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting");
        const child = yield* open(quest.threadId, "Hello");
        expect(yield* isRitualQuest(quest.missionId)).toBe(false);
        expect(yield* isRitualTopThread(quest.threadId)).toBe(false);
        expect(yield* readThreadKind(quest.threadId)).toBe("quest");
        expect(yield* readThreadKind(child.threadId)).toBe("errand");
      }),
    ),
  );
});
