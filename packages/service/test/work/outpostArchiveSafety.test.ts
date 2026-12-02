import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { seedLegacyErrand } from "../fixtures/legacyErrands.ts";
import { call, fixture, open, read, send, settle, withService } from "../fixtures/service.ts";

const list = () => call({ _tag: "ListMissions", isArchived: false, search: null, state: null, workspaceId: null });
const create = Effect.gen(function* () {
  yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
  const outpost = (yield* list()).workspaces[0];
  if (outpost === undefined) return yield* Effect.die("No outpost");
  return outpost;
});
const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

describe("confirming an outpost archive safely", () => {
  it.live("returns the quest's current parent when it moved after its ending preview", () =>
    withService(
      Effect.gen(function* () {
        const source = yield* create;
        yield* call({ _tag: "CreateOutpost", name: "Notes", path: null });
        const destination = (yield* list()).workspaces.find((outpost) => outpost.name === "notes");
        if (destination === undefined) return yield* Effect.die("No destination");
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: source.id, requestId: "new" });
        const preview = yield* call({ _tag: "PreviewEnding", ending: "Archived", missionId: quest.missionId });
        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: destination.id });
        const parent = yield* call({
          _tag: "EndMission",
          ending: "Archived",
          missionId: quest.missionId,
          snapshot: preview.snapshot,
        });
        expect(parent).toEqual({ workspaceId: destination.id, workspaceName: "notes" });
      }),
    ),
  );

  it.live("refuses a stale confirmation when an idle errand is added behind the running limit", () =>
    withService(
      Effect.gen(function* () {
        const outpost = yield* create;
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "new" });
        for (let index = 0; index < 8; index++) {
          const side = yield* open(quest.threadId, "wait 10000");
          yield* settle(quest.missionId, (detail) => detail.thread.state === "Underway", side.threadId);
        }
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        const idle = yield* open(quest.threadId, "Waiting for a running slot");
        expect((yield* read(quest.missionId, idle.threadId)).thread.state).toBe("Resting");
        expect(
          yield* Effect.flip(call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id })),
        ).toMatchObject({ kind: "StaleVersion" });
      }),
    ),
  );

  it.live("refuses stale quest counts without hiding or archiving anything", () =>
    withService(
      Effect.gen(function* () {
        const outpost = yield* create;
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "new" });
        expect(
          yield* Effect.flip(call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id })),
        ).toMatchObject({ kind: "StaleVersion" });
        expect((yield* list()).workspaces).toHaveLength(1);
        expect((yield* read(quest.missionId)).mission.state).toBe("Fresh");
      }),
    ),
  );

  it.live("rechecks and stops working errands at every depth", () =>
    withService(
      Effect.gen(function* () {
        const outpost = yield* create;
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "new" });
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        const side = yield* open(quest.threadId, "wait 5000");
        const deep = yield* seedLegacyErrand(side.threadId, "wait 5000");
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Underway", deep.threadId);
        expect(
          yield* Effect.flip(call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id })),
        ).toMatchObject({ kind: "StaleVersion" });
        const current = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        expect(current.workingCount).toBeGreaterThanOrEqual(2);
        yield* call({ _tag: "ArchiveOutpost", snapshot: current.snapshot, workspaceId: outpost.id });
        expect((yield* read(quest.missionId, side.threadId)).thread.state).toBe("Stopped");
        expect((yield* read(quest.missionId, deep.threadId)).thread.state).toBe("Stopped");
      }),
    ),
  );

  it.live("keeps a folder outpost and its individual quest archives through a service restart", () => {
    const value = fixture();
    fixtures.push(value);
    const filename = join(value.directory, "keep.txt");
    writeFileSync(filename, "keep this file");
    return Effect.gen(function* () {
      const original = yield* Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Folder garden", path: value.directory });
        const outpost = (yield* list()).workspaces[0];
        if (outpost === undefined) return yield* Effect.die("No outpost");
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "new" });
        yield* send(quest.threadId, "A saved conversation");
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting" && detail.messages.length === 2);
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        return { outpost, quest };
      }).pipe(Effect.provide(value.layer));
      yield* Effect.gen(function* () {
        const outposts = yield* call({ _tag: "ListArchivedOutposts" });
        const saved = outposts[0];
        if (saved === undefined) return yield* Effect.die("Archive did not survive restart");
        expect(saved.outpost).toEqual({
          id: original.outpost.id,
          name: original.outpost.name,
          path: original.outpost.path,
          realmId: defaultRealmId,
        });
        expect((yield* read(original.quest.missionId)).messages).toHaveLength(2);
        yield* call({
          _tag: "RestoreOutpost",
          appearance: null,
          shouldStartAfresh: false,
          snapshot: saved.snapshot,
          workspaceId: original.outpost.id,
        });
        expect((yield* list()).missions[0]?.id).toBe(original.quest.missionId);
        expect(existsSync(filename)).toBe(true);
      }).pipe(Effect.provide(value.layer));
    });
  });
});
