import { describe, expect, it } from "@effect/vitest";
import type { RitualCompanion } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { call, fixture, read, settle } from "../fixtures/service.ts";

const list = () => call({ _tag: "ListMissions", isArchived: false, search: null, state: null, workspaceId: null });
const listArchived = () =>
  call({ _tag: "ListMissions", isArchived: true, search: null, state: null, workspaceId: null });
const claude: RitualCompanion = { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" };
const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

/** An outpost tied to the fixture's folder, so a Ritual can be made in it. */
const createFolderOutpost = Effect.fnUntraced(function* (path: string) {
  yield* call({ _tag: "CreateOutpost", name: "Garden", path });
  const outpost = (yield* list()).workspaces[0];
  if (outpost === undefined) return yield* Effect.die("No outpost");
  return outpost;
});

const createRitual = (path: string, instruction = "Hello") =>
  call({
    _tag: "CreateRitual",
    fallbacks: [],
    instruction,
    primary: claude,
    requestId: crypto.randomUUID(),
    schedule: { _tag: "Daily", time: "07:00" },
    title: "Morning digest",
    workspacePath: path,
  });

const runWithFolder = <Value, Failure, Requirements>(
  body: (path: string) => Effect.Effect<Value, Failure, Requirements>,
) => {
  const value = fixture();
  fixtures.push(value);
  return body(value.directory).pipe(Effect.provide(value.layer));
};

describe("choosing what an outpost archive does with its quests and Rituals", () => {
  it.live("lists the active quests by title and the Rituals apart from them", () =>
    runWithFolder((path) =>
      Effect.gen(function* () {
        const outpost = yield* createFolderOutpost(path);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "one" });
        yield* call({ _tag: "RenameMission", missionId: quest.missionId, title: "Plant the beans" });
        const ritual = yield* createRitual(path);
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        expect(preview.quests).toEqual([{ id: quest.missionId, isWorking: false, title: "Plant the beans" }]);
        expect(preview.questCount).toBe(1);
        expect(preview.rituals).toEqual([{ id: ritual.ritualId, isOn: true, title: "Morning digest" }]);
      }),
    ),
  );

  it.live("moves the chosen quests to the Borderlands and archives the others with the outpost", () =>
    runWithFolder((path) =>
      Effect.gen(function* () {
        const outpost = yield* createFolderOutpost(path);
        const keep = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "keep" });
        const leave = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "leave" });
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({
          _tag: "ArchiveOutpost",
          movedQuestIds: [keep.missionId],
          snapshot: preview.snapshot,
          workspaceId: outpost.id,
        });
        const active = (yield* list()).missions;
        expect(active.map((quest) => quest.id)).toEqual([keep.missionId]);
        expect(active[0]?.workspaceId).toBeNull();
        expect((yield* listArchived()).missions.map((quest) => quest.id)).toEqual([leave.missionId]);
        // Restoring the outpost does not pull the moved quest back.
        const saved = (yield* call({ _tag: "ListArchivedOutposts" }))[0];
        if (saved === undefined) return yield* Effect.die("No archived outpost");
        yield* call({
          _tag: "RestoreOutpost",
          appearance: null,
          shouldStartAfresh: false,
          snapshot: saved.snapshot,
          workspaceId: outpost.id,
        });
        expect((yield* list()).missions.find((quest) => quest.id === keep.missionId)?.workspaceId).toBeNull();
        expect((yield* list()).missions.find((quest) => quest.id === leave.missionId)?.workspaceId).toBe(outpost.id);
      }),
    ),
  );

  it.live("refuses to move a quest at work, a stranger, or a Ritual's quest, and changes nothing", () =>
    runWithFolder((path) =>
      Effect.gen(function* () {
        const outpost = yield* createFolderOutpost(path);
        const working = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "work" });
        yield* call({
          _tag: "SendMessage",
          delivery: null,
          requestId: "go",
          text: "wait 5000",
          threadId: working.threadId,
        });
        yield* settle(working.missionId, (detail) => detail.thread.state === "Underway");
        const stranger = yield* call({ _tag: "StartEmptyQuest", outpostId: null, requestId: "free" });
        const ritual = yield* createRitual(path);
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        expect(preview.quests.find((quest) => quest.id === working.missionId)?.isWorking).toBe(true);
        for (const id of [working.missionId, stranger.missionId, ritual.missionId]) {
          expect(
            yield* Effect.flip(
              call({
                _tag: "ArchiveOutpost",
                movedQuestIds: [id],
                snapshot: preview.snapshot,
                workspaceId: outpost.id,
              }),
            ),
          ).toMatchObject({ kind: "InvalidInput" });
        }
        expect((yield* list()).workspaces.map((each) => each.id)).toEqual([outpost.id]);
        expect((yield* read(working.missionId)).thread.state).toBe("Underway");
      }),
    ),
  );

  it.live("switches the outpost's Rituals off, keeps them and their quests, and leaves them off after a restore", () =>
    runWithFolder((path) =>
      Effect.gen(function* () {
        const outpost = yield* createFolderOutpost(path);
        const ritual = yield* createRitual(path);
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        const archived = yield* call({ _tag: "ReadRitual", missionId: ritual.missionId });
        expect(archived).toMatchObject({ isOn: false, isOutpostArchived: true, nextRunAt: null });
        expect((yield* listArchived()).missions).toEqual([]);
        // Neither the switch nor a manual run works until the outpost is restored.
        const update = (isOn: boolean) =>
          call({
            _tag: "UpdateRitual",
            fallbacks: [],
            instruction: archived?.instruction ?? "",
            isOn,
            primary: claude,
            ritualId: ritual.ritualId,
            schedule: { _tag: "Daily", time: "07:00" },
            title: "Morning digest",
          });
        expect(yield* Effect.flip(update(true))).toMatchObject({ kind: "InvalidInput" });
        expect(yield* Effect.flip(call({ _tag: "RunRitual", ritualId: ritual.ritualId }))).toMatchObject({
          kind: "InvalidInput",
        });
        const saved = (yield* call({ _tag: "ListArchivedOutposts" }))[0];
        if (saved === undefined) return yield* Effect.die("No archived outpost");
        yield* call({
          _tag: "RestoreOutpost",
          appearance: null,
          shouldStartAfresh: true,
          snapshot: saved.snapshot,
          workspaceId: outpost.id,
        });
        expect(yield* call({ _tag: "ReadRitual", missionId: ritual.missionId })).toMatchObject({
          isOn: false,
          isOutpostArchived: false,
        });
        yield* update(true);
        expect((yield* call({ _tag: "ReadRitual", missionId: ritual.missionId }))?.isOn).toBe(true);
      }),
    ),
  );

  it.live("stops a Ritual's run underway and counts it among the threads at work", () =>
    runWithFolder((path) =>
      Effect.gen(function* () {
        const outpost = yield* createFolderOutpost(path);
        const ritual = yield* createRitual(path, "wait 5000");
        yield* call({ _tag: "RunRitual", ritualId: ritual.ritualId });
        // A run works in its errand beneath the Ritual (CHG-0616); the preview counts it among the threads at work.
        const underway = yield* settle(ritual.missionId, (detail) => {
          const errand = detail.threads.find(
            (thread) => thread.parentId === detail.mission.topThreadId && thread.isAside === false,
          );
          return errand !== undefined && errand.state === "Underway";
        });
        const [errand] = underway.threads.filter(
          (thread) => thread.parentId === underway.mission.topThreadId && thread.isAside === false,
        );
        if (errand === undefined) return yield* Effect.die("No run errand");
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        expect(preview.workingCount).toBe(1);
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        expect((yield* read(ritual.missionId, errand.id)).thread.state).toBe("Stopped");
      }),
    ),
  );
});
