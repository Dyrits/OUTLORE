import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { call, tool, withService } from "../fixtures/service.ts";

describe("recovering outposts safely", () => {
  it.live("refuses a stale wipe when lore changed after the owner saw its preview", () =>
    withService(
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
        const list = yield* call({
          _tag: "ListMissions",
          isArchived: false,
          search: null,
          state: null,
          workspaceId: null,
        });
        const outpost = list.workspaces[0];
        if (outpost === undefined) return yield* Effect.die("No outpost");
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: outpost.id, requestId: "quest" });
        yield* tool(quest.threadId, "save_intel", { kind: "fact", scope: "workspace", text: "An outpost fact." });
        const original = yield* call({
          _tag: "ListIntel",
          scope: "Workspace",
          state: null,
          threadId: null,
          workspaceId: outpost.id,
        });
        const entry = original.loreEntries[0];
        if (entry === undefined) return yield* Effect.die("No lore");
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        const wipe = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({ _tag: "EditIntel", loreEntryId: entry.id, text: "The updated outpost fact." });
        expect(
          yield* Effect.flip(
            call({
              _tag: "RestoreOutpost",
              appearance: null,
              shouldStartAfresh: true,
              snapshot: wipe.snapshot,
              workspaceId: outpost.id,
            }),
          ),
        ).toMatchObject({ kind: "StaleVersion" });
        const after = yield* call({
          _tag: "ListIntel",
          scope: "Workspace",
          state: null,
          threadId: null,
          workspaceId: outpost.id,
        });
        expect(after.loreEntries.map((value) => value.text)).toEqual(["The updated outpost fact."]);
        expect(yield* call({ _tag: "ListArchivedOutposts" })).toHaveLength(1);
      }),
    ),
  );

  it.live("ignores archived outpost names when checking a new name but warns on restoring a collision", () =>
    withService(
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
        const list = yield* call({
          _tag: "ListMissions",
          isArchived: false,
          search: null,
          state: null,
          workspaceId: null,
        });
        const outpost = list.workspaces[0];
        if (outpost === undefined) return yield* Effect.die("No outpost");
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
        const recovery = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
        const restore = {
          _tag: "RestoreOutpost" as const,
          appearance: null,
          shouldStartAfresh: false,
          snapshot: recovery.snapshot,
          workspaceId: outpost.id,
        };
        expect(yield* Effect.flip(call(restore))).toMatchObject({ kind: "InvalidInput" });
        yield* call({ ...restore, allowDuplicateName: true });
        expect(yield* call({ _tag: "ListArchivedOutposts" })).toEqual([]);
      }),
    ),
  );
});
