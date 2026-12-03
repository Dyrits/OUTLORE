import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type ThreadState } from "@outlore/contracts";
import { Effect } from "effect";
import { readRealmActivity } from "../../src/work/realmActivity.ts";
import { withService } from "../fixtures/service.ts";
import {
  makeWorkRealm,
  seedErrand,
  seedMessage,
  seedOutpost,
  seedQuest,
  seedQuestion,
  seedTurn,
} from "./realmFeedSeeds.ts";

const threadIdsOf = (rows: ReadonlyArray<{ readonly threadId: string }>) => rows.map((row) => row.threadId);

describe("reading a Realm's sidebar activity", () => {
  it.effect("lists a quest in Attention under Needs you with its Outpost", () =>
    withService(
      Effect.gen(function* () {
        yield* seedOutpost("w-garden", "garden", defaultRealmId);
        yield* seedQuest("m-1", defaultRealmId, { outpostId: "w-garden", state: "Attention" });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(activity.needsYou).toMatchObject([
          { isErrand: false, missionId: "m-1", outpostId: "w-garden", outpostName: "garden", threadId: "t-m-1" },
        ]);
        expect(activity.running).toEqual([]);
      }),
    ),
  );

  it.effect("lists an errand in Attention under Needs you with its own Outpost and title", () =>
    withService(
      Effect.gen(function* () {
        yield* seedOutpost("w-garden", "garden", defaultRealmId);
        yield* seedOutpost("w-shed", "shed", defaultRealmId);
        yield* seedQuest("m-1", defaultRealmId, { outpostId: "w-garden" });
        yield* seedErrand("e-1", "m-1", { outpostId: "w-shed", state: "Attention" });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(activity.needsYou).toMatchObject([
          { isErrand: true, outpostId: "w-shed", outpostName: "shed", threadId: "e-1", title: "Errand e-1" },
        ]);
      }),
    ),
  );

  it.effect("lists a quest and an errand that are Underway under Running", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { state: "Underway" });
        yield* seedQuest("m-2", defaultRealmId);
        yield* seedErrand("e-2", "m-2", { state: "Underway" });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(threadIdsOf(activity.running).toSorted()).toEqual(["e-2", "t-m-1"]);
        expect(activity.needsYou).toEqual([]);
      }),
    ),
  );

  it.effect("lists a thread in Attention that holds no open question", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { state: "Attention" });
        yield* seedQuestion("q-answered", "m-1", "t-m-1", 50, "Allowed");
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(threadIdsOf(activity.needsYou)).toEqual(["t-m-1"]);
      }),
    ),
  );

  it.effect.each([
    "Failed",
    "Waiting",
    "Resting",
    "Stopped",
    "Fulfilled",
  ] as const satisfies ReadonlyArray<ThreadState>)("lists neither a quest nor an errand that is %s", (state) =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { state });
        yield* seedErrand("e-1", "m-1", { state });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(activity).toEqual({ needsYou: [], running: [] });
      }),
    ),
  );

  it.effect("leaves out an archived errand and an errand being deleted", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId);
        yield* seedErrand("e-archived", "m-1", { archivedAt: 5, state: "Attention" });
        yield* seedErrand("e-deleting", "m-1", { isDeleting: true, state: "Underway" });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(activity).toEqual({ needsYou: [], running: [] });
      }),
    ),
  );

  it.effect("leaves out a quest marked done and a quest archived, with their errands", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-done", defaultRealmId, { ending: "Fulfilled", state: "Attention" });
        yield* seedErrand("e-done", "m-done", { state: "Underway" });
        yield* seedQuest("m-archived", defaultRealmId, { ending: "Archived", state: "Underway" });
        yield* seedErrand("e-archived", "m-archived", { state: "Attention" });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(activity).toEqual({ needsYou: [], running: [] });
      }),
    ),
  );

  it.effect("leaves out a quest being deleted", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { isDeleting: true, state: "Underway" });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(activity).toEqual({ needsYou: [], running: [] });
      }),
    ),
  );

  it.effect("leaves out Chronicler's and a Companion's quests", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-chronicler", defaultRealmId, { isChronicler: true, state: "Attention" });
        yield* seedQuest("m-companion", defaultRealmId, { isCompanion: true, state: "Underway" });
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(activity).toEqual({ needsYou: [], running: [] });
      }),
    ),
  );

  it.effect("lists only the rows of the Realm asked for", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedQuest("m-home", defaultRealmId, { state: "Attention" });
        yield* seedQuest("m-work", work.id, { state: "Attention" });
        yield* seedErrand("e-work", "m-work", { state: "Underway" });
        expect(threadIdsOf((yield* readRealmActivity(defaultRealmId)).needsYou)).toEqual(["t-m-home"]);
        const workActivity = yield* readRealmActivity(work.id);
        expect(threadIdsOf(workActivity.needsYou)).toEqual(["t-m-work"]);
        expect(threadIdsOf(workActivity.running)).toEqual(["e-work"]);
      }),
    ),
  );

  it.effect("gives a quest row the number of errands the owner can open beneath it", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { state: "Underway" });
        yield* seedErrand("e-shown-1", "m-1");
        yield* seedErrand("e-shown-2", "m-1", { state: "Waiting" });
        yield* seedErrand("e-archived", "m-1", { archivedAt: 5 });
        yield* seedErrand("e-deleting", "m-1", { isDeleting: true });
        const [row] = (yield* readRealmActivity(defaultRealmId)).running;
        expect(row?.errandCount).toBe(2);
      }),
    ),
  );

  it.effect("gives an errand row no errands of its own", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId);
        yield* seedErrand("e-1", "m-1", { state: "Underway" });
        yield* seedErrand("e-2", "m-1");
        const [row] = (yield* readRealmActivity(defaultRealmId)).running;
        expect(row).toMatchObject({ errandCount: 0, threadId: "e-1" });
      }),
    ),
  );

  it.effect("dates a waiting thread from its oldest open question, not from its quest's last activity", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { lastActivityAt: 900 });
        yield* seedErrand("e-1", "m-1", { state: "Attention" });
        yield* seedQuestion("q-newer", "m-1", "e-1", 300);
        yield* seedQuestion("q-older", "m-1", "e-1", 200);
        yield* seedQuestion("q-answered", "m-1", "e-1", 100, "Allowed");
        const [row] = (yield* readRealmActivity(defaultRealmId)).needsYou;
        expect(row?.since).toBe(200);
      }),
    ),
  );

  it.effect("dates a thread held in Attention without a question from its last message", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { lastActivityAt: 900, state: "Attention" });
        yield* seedMessage("msg-1", "m-1", "t-m-1", 120);
        yield* seedMessage("msg-2", "m-1", "t-m-1", 140);
        const [row] = (yield* readRealmActivity(defaultRealmId)).needsYou;
        expect(row?.since).toBe(140);
      }),
    ),
  );

  it.effect("dates a held thread with no message from its quest's last activity", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { lastActivityAt: 900, state: "Attention" });
        const [row] = (yield* readRealmActivity(defaultRealmId)).needsYou;
        expect(row?.since).toBe(900);
      }),
    ),
  );

  it.effect("dates a running thread from the start of its running turn, not from its quest's last activity", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { lastActivityAt: 900 });
        yield* seedErrand("e-1", "m-1", { state: "Underway" });
        yield* seedTurn("turn-ended", "e-1", 100, "completed");
        yield* seedTurn("turn-running", "e-1", 400);
        const [row] = (yield* readRealmActivity(defaultRealmId)).running;
        expect(row?.since).toBe(400);
      }),
    ),
  );

  it.effect("dates a running thread with no running turn from its quest's last activity", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId, { lastActivityAt: 900, state: "Underway" });
        const [row] = (yield* readRealmActivity(defaultRealmId)).running;
        expect(row?.since).toBe(900);
      }),
    ),
  );

  it.effect("orders Needs you from the longest wait to the shortest, ties by thread", () =>
    withService(
      Effect.gen(function* () {
        for (const [questId, askedAt] of [
          ["m-1", 300],
          ["m-2", 100],
          ["m-3", 200],
          ["m-4", 200],
        ] as const) {
          yield* seedQuest(questId, defaultRealmId, { state: "Attention" });
          yield* seedQuestion(`q-${questId}`, questId, `t-${questId}`, askedAt);
        }
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(threadIdsOf(activity.needsYou)).toEqual(["t-m-2", "t-m-3", "t-m-4", "t-m-1"]);
      }),
    ),
  );

  it.effect("orders Running from the latest start to the earliest, ties by thread", () =>
    withService(
      Effect.gen(function* () {
        for (const [questId, startedAt] of [
          ["m-1", 100],
          ["m-2", 300],
          ["m-3", 200],
          ["m-4", 200],
        ] as const) {
          yield* seedQuest(questId, defaultRealmId, { state: "Underway" });
          yield* seedTurn(`turn-${questId}`, `t-${questId}`, startedAt);
        }
        const activity = yield* readRealmActivity(defaultRealmId);
        expect(threadIdsOf(activity.running)).toEqual(["t-m-2", "t-m-3", "t-m-4", "t-m-1"]);
      }),
    ),
  );
});
