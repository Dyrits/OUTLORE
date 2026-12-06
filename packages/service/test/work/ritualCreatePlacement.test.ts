import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import type { Request, WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { fakeHarnessLayer, Service, serviceLayer } from "../../src/index.ts";
import { call } from "../fixtures/service.ts";

// Making a Ritual from a channel whose Outpost is tied to no folder (rituals, Creation): the Outpost is named by id,
// since no path names it, and its own Realm applies.

const directories: string[] = [];
const databaseFile = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-test-"));
  directories.push(directory);
  return join(directory, "outlore.sqlite");
};
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const live = (filename: string) =>
  serviceLayer({
    filename,
    harness: fakeHarnessLayer("10 millis"),
    homeFolder: join(filename, ".."),
    scratchRoot: join(filename, "..", "missions"),
  });

const failureOf = <R extends Request>(request: R) =>
  Effect.gen(function* () {
    const service = yield* Service;
    return yield* Effect.flip(service.handle(request));
  });

const list = () =>
  call({ _tag: "ListMissions", includeRituals: true, isArchived: false, search: null, state: null, workspaceId: null });

const createRitualRequest = (outpostId: WorkspaceId | null): Extract<Request, { _tag: "CreateRitual" }> => ({
  _tag: "CreateRitual",
  fallbacks: [],
  instruction: "Summarise the day.",
  ...(outpostId === null ? {} : { outpostId }),
  primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
  requestId: crypto.randomUUID(),
  schedule: { _tag: "Daily", time: "07:00" },
  title: "Morning digest",
  workspacePath: null,
});

const createRitualIn = (outpostId: WorkspaceId | null) => call(createRitualRequest(outpostId));

describe("creating a Ritual in an outpost tied to no folder", () => {
  it.effect("places it in the outpost its channel named by id, and refuses an unknown outpost", () =>
    Effect.gen(function* () {
      yield* call({ _tag: "CreateOutpost", name: "Garden", path: null });
      const [outpost] = (yield* list()).workspaces;
      if (outpost === undefined) return yield* Effect.die("No outpost was made.");

      const placed = yield* createRitualIn(outpost.id);
      const borderlands = yield* createRitualIn(null);
      const byId = new Map((yield* list()).missions.map((each) => [each.id, each]));
      expect(byId.get(placed.missionId)).toMatchObject({ workspaceId: outpost.id, workspaceName: "garden" });
      expect(byId.get(borderlands.missionId)).toMatchObject({ workspaceId: null, workspaceName: null });

      const refused = yield* failureOf(createRitualRequest("missing" as WorkspaceId));
      expect(refused).toMatchObject({ kind: "InvalidInput", message: "No such outpost." });

      const conflicted = yield* failureOf({ ...createRitualRequest(outpost.id), workspacePath: "/tmp/some-folder" });
      expect(conflicted).toMatchObject({
        kind: "InvalidInput",
        message: "Choose either an Outpost by id or a folder path, not both.",
      });

      const folder = mkdtempSync(join(tmpdir(), "outlore-outpost-"));
      directories.push(folder);
      yield* call({ _tag: "CreateOutpost", name: "Workshop", path: folder });
      const folderOutpost = (yield* list()).workspaces.find((each) => each.path !== null);
      if (folderOutpost === undefined) return yield* Effect.die("No folder outpost was made.");
      const byIdWithFolder = yield* failureOf(createRitualRequest(folderOutpost.id));
      expect(byIdWithFolder).toMatchObject({
        kind: "InvalidInput",
        message: "Name an Outpost with a folder by its folder path, not by id.",
      });
    }).pipe(Effect.provide(live(databaseFile()))),
  );
});
