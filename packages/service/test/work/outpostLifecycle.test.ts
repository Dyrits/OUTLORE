import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { call, read, send, settle, tool, withService } from "../fixtures/service.ts";

const list = (isArchived = false) =>
  call({ _tag: "ListMissions", isArchived, search: null, state: null, workspaceId: null });

describe("archiving and restoring outposts", () => {
  it.live("restores the outpost's quests without reopening a previously archived quest", () =>
    withService(
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
        const outpost = (yield* list()).workspaces[0];
        if (outpost === undefined) return yield* Effect.die("No outpost");
        const active = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "active" });
        const archived = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "archived" });
        // A quest that used no tokens is deleted when archived, so this one works a turn first.
        yield* send(archived.threadId, "usage 5 5 0 0");
        yield* settle(archived.missionId, (current) => current.thread.state === "Resting");
        const ending = yield* call({ _tag: "PreviewEnding", ending: "Archived", missionId: archived.missionId });
        yield* call({
          _tag: "EndMission",
          ending: "Archived",
          missionId: archived.missionId,
          snapshot: ending.snapshot,
        });
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        expect(preview.questCount).toBe(2);
        expect((yield* list()).missions).toHaveLength(1);
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        expect((yield* list()).workspaces).toEqual([]);
        expect((yield* list()).missions).toEqual([]);
        const saved = yield* call({ _tag: "ListArchivedOutposts" });
        expect(saved[0]?.outpost.id).toBe(outpost.id);
        const recovery = saved[0];
        if (recovery === undefined) return yield* Effect.die("No archived outpost");
        yield* call({
          _tag: "RestoreOutpost",
          appearance: null,
          shouldStartAfresh: false,
          snapshot: recovery.snapshot,
          workspaceId: outpost.id,
        });
        expect((yield* list()).missions.map((quest) => quest.id)).toEqual([active.missionId]);
        expect((yield* read(archived.missionId)).mission.state).toBe("Archived");
        expect((yield* list()).workspaces[0]?.id).toBe(outpost.id);
      }),
    ),
  );

  it.live("refuses implicit reuse of an archived folder or work in its hidden quests", () =>
    withService(
      Effect.gen(function* () {
        const roots = yield* call({ _tag: "BrowseFolders", path: null, shouldIncludeHidden: false });
        const path = roots.folders[0]?.path;
        if (path === undefined) return yield* Effect.die("No folder");
        yield* call({ _tag: "CreateOutpost", name: "Garden", path });
        const outpost = (yield* list()).workspaces[0];
        if (outpost === undefined) return yield* Effect.die("No outpost");
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "quest" });
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        expect(yield* Effect.flip(call({ _tag: "CreateOutpost", name: "New garden", path }))).toMatchObject({
          kind: "InvalidInput",
        });
        expect(
          yield* Effect.flip(
            call({
              _tag: "StartEmptyQuest",
              outpostId: outpost.id,
              requestId: "hidden",
            }),
          ),
        ).toMatchObject({ kind: "InvalidInput" });
        expect(
          yield* Effect.flip(
            call({
              _tag: "SendMessage",
              delivery: null,
              requestId: "hidden-message",
              text: "hello",
              threadId: quest.threadId,
            }),
          ),
        ).toMatchObject({ kind: "InvalidInput" });
        expect(yield* Effect.flip(call({ _tag: "ReopenMission", missionId: quest.missionId }))).toMatchObject({
          kind: "InvalidInput",
        });
        expect((yield* call({ _tag: "FindArchivedOutpost", path }))?.outpost.id).toBe(outpost.id);
        expect((yield* list()).missions).toEqual([]);
      }),
    ),
  );

  it.live("requires confirmation before creating or renaming to a duplicate active name", () =>
    withService(
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
        expect(yield* Effect.flip(call({ _tag: "CreateOutpost", name: "garden", path: null }))).toMatchObject({
          kind: "InvalidInput",
          message: expect.stringContaining("active outpost"),
        });
        yield* call({ _tag: "CreateOutpost", allowDuplicateName: true, name: "Garden", path: null });
        yield* call({ _tag: "CreateOutpost", name: "Notes", path: null });
        const notes = (yield* list()).workspaces.find((outpost) => outpost.name === "notes");
        if (notes === undefined) return yield* Effect.die("No notes outpost");
        expect(
          yield* Effect.flip(call({ _tag: "RenameOutpost", name: "Garden", workspaceId: notes.id })),
        ).toMatchObject({
          kind: "InvalidInput",
        });
        yield* call({ _tag: "RenameOutpost", allowDuplicateName: true, name: "Garden", workspaceId: notes.id });
        expect((yield* list()).workspaces).toHaveLength(3);
      }),
    ),
  );

  it.live("starts afresh with only outpost lore deleted recoverably and all old quests archived", () =>
    withService(
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
        const outpost = (yield* list()).workspaces[0];
        if (outpost === undefined) return yield* Effect.die("No outpost");
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "quest" });
        yield* tool(quest.threadId, "save_intel", { kind: "fact", scope: "workspace", text: "Outpost fact." });
        yield* tool(quest.threadId, "save_intel", { kind: "fact", scope: "mission", text: "Quest fact." });
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        expect(preview.loreCount).toBe(1);
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        const saved = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({
          _tag: "RestoreOutpost",
          appearance: { name: "Fresh garden" },
          shouldStartAfresh: true,
          snapshot: saved.snapshot,
          workspaceId: outpost.id,
        });
        expect((yield* list()).workspaces[0]).toMatchObject({ id: outpost.id, name: "fresh-garden" });
        expect((yield* list()).missions).toEqual([]);
        expect((yield* read(quest.missionId)).mission.state).toBe("Archived");
        const current = yield* call({
          _tag: "ListIntel",
          scope: null,
          state: null,
          threadId: quest.threadId,
        });
        expect(current.loreEntries.map((entry) => entry.text)).toEqual(["Quest fact."]);
        const deleted = yield* call({
          _tag: "ListIntel",
          scope: "Workspace",
          state: "Deleted",
          threadId: null,
          workspaceId: outpost.id,
        });
        const entry = deleted.deleted[0];
        if (entry === undefined) return yield* Effect.die("No deleted lore");
        const history = yield* call({ _tag: "ReadIntelHistory", loreEntryId: entry.id });
        const removal = history.entries.find((change) => change.kind === "Deleted");
        if (removal === undefined) return yield* Effect.die("No deletion history");
        yield* call({ _tag: "UndoIntelChange", entryId: removal.id });
        expect((yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id })).loreCount).toBe(1);
      }),
    ),
  );
});
