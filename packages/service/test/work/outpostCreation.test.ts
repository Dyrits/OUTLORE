import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { call, withService } from "../fixtures/service.ts";

it.live("creates, acknowledges a name collision, and offers an archived folder without changing it", () =>
  withService(
    Effect.gen(function* () {
      const given = {
        _tag: "CreateOutpost",
        name: "Garden",
        path: null,
        shouldAnswerOutcome: true,
      } as const;
      expect(yield* call(given)).toEqual({ _tag: "Created" });
      expect(yield* call({ ...given, name: "garden" })).toEqual({ _tag: "NameTaken", name: "garden" });
      expect(yield* call({ ...given, allowDuplicateName: true })).toEqual({ _tag: "Created" });
      const roots = yield* call({ _tag: "BrowseFolders", path: null, shouldIncludeHidden: false });
      const path = roots.folders[0]?.path;
      if (path === undefined) return yield* Effect.die("No folder");
      expect(yield* call({ ...given, name: "Folder", path })).toEqual({ _tag: "Created" });
      const listed = yield* call({
        _tag: "ListMissions",
        isArchived: false,
        search: null,
        state: null,
        workspaceId: null,
      });
      const outpost = listed.workspaces.find((outpost) => outpost.path === path);
      if (outpost === undefined) return yield* Effect.die("No outpost");
      const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpost.id });
      yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpost.id });
      const outcome = yield* call({ ...given, path });
      expect(outcome).toMatchObject({
        _tag: "ArchivedMatch",
        archived: { outpost: { id: outpost.id, name: "folder" } },
      });
      expect(yield* call({ _tag: "ListArchivedOutposts" })).toHaveLength(1);
    }),
  ),
);
