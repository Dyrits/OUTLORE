import { mkdirSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import type { MissionId, Request } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { Service } from "../../src/index.ts";
import { prepareStartingContext } from "../../src/work/startingContext.ts";
import { seedLegacyErrand } from "../fixtures/legacyErrands.ts";
import { call, fixture, open, read, send, settle, start } from "../fixtures/service.ts";

const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

/** Runs a check on a service whose data folder also holds two folders to tie outposts to. */
const withService = <A, E, R>(body: (folders: { garden: string; workshop: string }) => Effect.Effect<A, E, R>) => {
  const value = fixture();
  fixtures.push(value);
  // Real paths, as an outpost stores them: the temporary folder is a link on macOS.
  const garden = join(realpathSync(value.directory), "garden");
  const workshop = join(realpathSync(value.directory), "workshop");
  mkdirSync(garden);
  mkdirSync(workshop);
  return body({ garden, workshop }).pipe(Effect.provide(value.layer));
};

const failureOf = (request: Request) =>
  Effect.gen(function* () {
    return yield* Effect.flip((yield* Service).handle(request));
  });

const listed = () => call({ _tag: "ListMissions", isArchived: false, search: null, state: null, workspaceId: null });

/** An outpost tied to a folder, or to none with a null path, and its id. */
const makeOutpost = (name: string, path: string | null) =>
  Effect.gen(function* () {
    yield* call({ _tag: "CreateOutpost", name, path });
    const outpost = (yield* listed()).workspaces.find((each) => each.name === name.toLowerCase());
    if (outpost === undefined) return yield* Effect.die(new Error(`no outpost ${name}`));
    return outpost.id;
  });

const outpostOf = (missionId: MissionId) =>
  Effect.gen(function* () {
    return (yield* listed()).missions.find((mission) => mission.id === missionId)?.workspaceId;
  });

const idle = (detail: { thread: { state: string } }) => detail.thread.state === "Resting";
const lastReplyOf = (detail: { messages: ReadonlyArray<{ sender: string; text: string }> }) =>
  detail.messages.filter((message) => message.sender === "agent").at(-1)?.text ?? "";

describe("moving a quest between outposts, and out of them", () => {
  it.live("moves the quest and every errand, and keeps the conversation", () =>
    withService(({ garden, workshop }) =>
      Effect.gen(function* () {
        const gardenId = yield* makeOutpost("Garden", garden);
        const workshopId = yield* makeOutpost("Workshop", workshop);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: gardenId, requestId: "q1" });
        yield* send(quest.threadId, "Hello");
        const before = yield* settle(quest.missionId, (detail) => detail.messages.length === 2 && idle(detail));
        const side = yield* open(quest.threadId, "Side");
        const grandchild = yield* seedLegacyErrand(side.threadId, "Deeper");
        yield* settle(quest.missionId, idle, grandchild.threadId);
        yield* settle(quest.missionId, idle, side.threadId);
        yield* settle(quest.missionId, idle);

        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: workshopId });

        expect(yield* outpostOf(quest.missionId)).toBe(workshopId);
        for (const threadId of [quest.threadId, side.threadId, grandchild.threadId]) {
          const detail = yield* read(quest.missionId, threadId);
          expect(detail.thread.workspace?.path).toBe(workshop);
        }
        const after = yield* read(quest.missionId);
        // The errand's first message stands in the quest as the errand's anchor.
        expect(after.messages.map((message) => message.text)).toEqual([
          ...before.messages.map((message) => message.text),
          "Side",
        ]);

        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: null });
        expect(yield* outpostOf(quest.missionId)).toBeNull();
        for (const threadId of [quest.threadId, side.threadId, grandchild.threadId]) {
          expect((yield* read(quest.missionId, threadId)).thread.workspace).toBeNull();
        }
      }),
    ),
  );

  it.live("moves a quest into an outpost tied to no folder, whose threads then use the scratch folder", () =>
    withService(({ garden }) =>
      Effect.gen(function* () {
        const gardenId = yield* makeOutpost("Garden", garden);
        const untiedId = yield* makeOutpost("Notes", null);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: gardenId, requestId: "q2" });
        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: untiedId });
        expect(yield* outpostOf(quest.missionId)).toBe(untiedId);
        expect((yield* read(quest.missionId)).thread.workspace).toBeNull();
      }),
    ),
  );

  it.live("refuses while a thread of the quest is in a turn, and changes nothing", () =>
    withService(({ garden, workshop }) =>
      Effect.gen(function* () {
        const gardenId = yield* makeOutpost("Garden", garden);
        const workshopId = yield* makeOutpost("Workshop", workshop);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: gardenId, requestId: "q3" });
        yield* send(quest.threadId, "wait 2000");
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Underway");

        const refusal = yield* failureOf({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: workshopId });
        expect(refusal).toMatchObject({ kind: "InvalidInput" });
        expect(yield* outpostOf(quest.missionId)).toBe(gardenId);
        expect((yield* read(quest.missionId)).thread.workspace?.path).toBe(garden);
      }),
    ),
  );

  it.live("refuses an unknown quest or outpost", () =>
    withService(({ garden }) =>
      Effect.gen(function* () {
        const gardenId = yield* makeOutpost("Garden", garden);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: null, requestId: "q4" });
        expect(
          yield* failureOf({ _tag: "MoveQuest", missionId: "missing" as never, outpostId: gardenId }),
        ).toMatchObject({
          kind: "NotFound",
        });
        expect(
          yield* failureOf({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: "missing" as never }),
        ).toMatchObject({ kind: "InvalidInput", message: "No such outpost." });
        expect(yield* outpostOf(quest.missionId)).toBeNull();
      }),
    ),
  );

  it.live("leaves a quest as it is when moved to where it already stands", () =>
    withService(({ garden }) =>
      Effect.gen(function* () {
        const gardenId = yield* makeOutpost("Garden", garden);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: gardenId, requestId: "q5" });
        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: gardenId });
        expect(yield* outpostOf(quest.missionId)).toBe(gardenId);
      }),
    ),
  );

  it.live(
    "keeps the harness session across a move, which still gives the thread its new folder and a journal line",
    () =>
      withService(({ garden }) =>
        Effect.gen(function* () {
          const gardenId = yield* makeOutpost("Garden", garden);
          const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: null, requestId: "q6" });
          const { threadId } = quest;
          yield* send(threadId, "runner");
          yield* settle(quest.missionId, (detail) => detail.messages.length === 2 && idle(detail));

          yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: gardenId });
          yield* send(threadId, "runner");
          const kept = yield* settle(quest.missionId, (detail) => detail.messages.length === 4 && idle(detail));
          expect(lastReplyOf(kept)).toBe(`Echo: claude/claude-sonnet-5-5/default/session fake-${threadId}`);

          yield* send(threadId, "cwd");
          const folder = yield* settle(quest.missionId, (detail) => detail.messages.length === 6 && idle(detail));
          expect(lastReplyOf(folder)).toBe(`Echo: ${garden}`);

          // Read as a session holding none of it yet would: the turns above were already given the journal line.
          expect((yield* prepareStartingContext(threadId)).note).toContain(
            "Moved by the user from no outpost to garden",
          );
        }),
      ),
  );

  // A quest held in Attention because its outpost's folder is gone stayed held after a move out of that outpost, with its
  // message waiting and nothing to say so (the owner's quest moved from an outpost whose folder had been deleted).
  it.live("frees a quest held for its missing folder, which then runs its waiting message at the destination", () =>
    withService(({ garden, workshop }) =>
      Effect.gen(function* () {
        const gardenId = yield* makeOutpost("Garden", garden);
        const workshopId = yield* makeOutpost("Workshop", workshop);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: gardenId, requestId: "q1" });
        yield* send(quest.threadId, "Hello");
        yield* settle(quest.missionId, (detail) => detail.messages.length === 2 && idle(detail));
        rmSync(garden, { recursive: true });
        yield* send(quest.threadId, "Again");
        const held = yield* settle(quest.missionId, (detail) => detail.thread.state === "Attention");
        expect(held.thread.blocker).toBe("MissingWorkspace");

        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: workshopId });

        const after = yield* settle(quest.missionId, (detail) => lastReplyOf(detail).includes("Again") && idle(detail));
        expect(after.thread.blocker).toBeNull();
      }),
    ),
  );

  it.live("reads the same threads at the destination: a moved quest lists under its new outpost", () =>
    withService(({ garden, workshop }) =>
      Effect.gen(function* () {
        const gardenId = yield* makeOutpost("Garden", garden);
        const workshopId = yield* makeOutpost("Workshop", workshop);
        const started = yield* start("Hello", garden);
        yield* settle(started.missionId, idle);
        expect(yield* outpostOf(started.missionId)).toBe(gardenId);
        yield* call({ _tag: "MoveQuest", missionId: started.missionId, outpostId: workshopId });
        const filtered = yield* call({
          _tag: "ListMissions",
          isArchived: false,
          search: null,
          state: null,
          workspaceId: workshopId,
        });
        expect(filtered.missions.map((mission) => mission.id)).toEqual([started.missionId]);
      }),
    ),
  );
});
