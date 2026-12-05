import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { listBoard, makeOutpost, makeQuest } from "../fixtures/realms.ts";
import { call, withService } from "../fixtures/service.ts";

const pinnedOutpostAt = (outpostId: WorkspaceId, isArchived = false) =>
  Effect.gen(function* () {
    const found = (yield* listBoard(isArchived)).workspaces.find((outpost) => outpost.id === outpostId);
    if (found === undefined) return yield* Effect.die(new Error(`Outpost ${outpostId} is not listed`));
    return found.pinnedAt;
  });

const archiveOutpost = (workspaceId: WorkspaceId) =>
  Effect.gen(function* () {
    const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId });
    yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId });
  });

const restoreOutpost = (workspaceId: WorkspaceId) =>
  Effect.gen(function* () {
    const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId });
    yield* call({
      _tag: "RestoreOutpost",
      appearance: null,
      shouldStartAfresh: false,
      snapshot: preview.snapshot,
      workspaceId,
    });
  });

describe("listing quests", () => {
  it.live("lists a quest without a Pin, though an earlier version stored one", () =>
    withService(
      Effect.gen(function* () {
        const quest = yield* makeQuest(defaultRealmId, null);
        const sql = yield* SqlClient.SqlClient;
        yield* sql`UPDATE missions SET pinned_at = 5 WHERE id = ${quest.missionId}`;
        const listed = (yield* listBoard()).missions.find((mission) => mission.id === quest.missionId);
        expect(listed).toBeDefined();
        expect(listed).not.toHaveProperty("pinnedAt");
      }),
    ),
  );
});

describe("pinning an Outpost", () => {
  it.live("lists the Outpost with its Pin until it is unpinned", () =>
    withService(
      Effect.gen(function* () {
        const outpostId = yield* makeOutpost(defaultRealmId, "api");
        yield* call({ _tag: "PinOutpost", isPinned: true, outpostId });
        const pinned = yield* pinnedOutpostAt(outpostId);
        yield* call({ _tag: "PinOutpost", isPinned: false, outpostId });
        expect(pinned).not.toBeNull();
        expect(yield* pinnedOutpostAt(outpostId)).toBeNull();
      }),
    ),
  );

  it.live("refuses an Outpost that is archived", () =>
    withService(
      Effect.gen(function* () {
        const outpostId = yield* makeOutpost(defaultRealmId, "api");
        yield* archiveOutpost(outpostId);
        const failure = yield* call({ _tag: "PinOutpost", isPinned: true, outpostId }).pipe(Effect.flip);
        expect(failure.kind).toBe("InvalidInput");
      }),
    ),
  );

  it.live("hides the Pin while the Outpost is archived and shows it again once it is restored", () =>
    withService(
      Effect.gen(function* () {
        const outpostId = yield* makeOutpost(defaultRealmId, "api");
        yield* makeQuest(defaultRealmId, outpostId);
        yield* call({ _tag: "PinOutpost", isPinned: true, outpostId });
        yield* archiveOutpost(outpostId);
        const whileArchived = yield* pinnedOutpostAt(outpostId, true);
        yield* restoreOutpost(outpostId);
        expect(whileArchived).toBeNull();
        expect(yield* pinnedOutpostAt(outpostId)).not.toBeNull();
      }),
    ),
  );
});
