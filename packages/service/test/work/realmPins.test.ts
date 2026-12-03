import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, MissionId, type WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { listBoard, makeOutpost, makeQuest, makeRealm } from "../fixtures/realms.ts";
import { call, withService } from "../fixtures/service.ts";

const pinnedQuestAt = (missionId: typeof MissionId.Type, isArchived = false) =>
  Effect.gen(function* () {
    const found = (yield* listBoard(isArchived)).missions.find((mission) => mission.id === missionId);
    if (found === undefined) return yield* Effect.die(new Error(`Quest ${missionId} is not listed`));
    return found.pinnedAt;
  });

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

describe("pinning a quest", () => {
  it.live("lists the quest with its Pin until it is unpinned", () =>
    withService(
      Effect.gen(function* () {
        const quest = yield* makeQuest(defaultRealmId, null);
        yield* call({ _tag: "PinQuest", isPinned: true, missionId: quest.missionId });
        const pinned = yield* pinnedQuestAt(quest.missionId);
        yield* call({ _tag: "PinQuest", isPinned: false, missionId: quest.missionId });
        expect(pinned).not.toBeNull();
        expect(yield* pinnedQuestAt(quest.missionId)).toBeNull();
      }),
    ),
  );

  it.live("refuses a quest that is not the owner's", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, is_guildmaster) VALUES ('chronicler-quest', 'chronicler-thread', 'Chronicler', 1, 1, 1)`;
        yield* sql`INSERT INTO threads (id, mission_id, state, title) VALUES ('chronicler-thread', 'chronicler-quest', 'Resting', 'Chronicler')`;
        const failure = yield* call({
          _tag: "PinQuest",
          isPinned: true,
          missionId: MissionId.make("chronicler-quest"),
        }).pipe(Effect.flip);
        expect(failure.kind).toBe("NotFound");
      }),
    ),
  );

  it.live("refuses a quest that is archived", () =>
    withService(
      Effect.gen(function* () {
        const outpostId = yield* makeOutpost(defaultRealmId, "api");
        const quest = yield* makeQuest(defaultRealmId, outpostId);
        yield* archiveOutpost(outpostId);
        const failure = yield* call({ _tag: "PinQuest", isPinned: true, missionId: quest.missionId }).pipe(Effect.flip);
        expect(failure.kind).toBe("InvalidInput");
      }),
    ),
  );

  it.live("hides the Pin while the quest is archived and shows it again once it is restored", () =>
    withService(
      Effect.gen(function* () {
        const outpostId = yield* makeOutpost(defaultRealmId, "api");
        const quest = yield* makeQuest(defaultRealmId, outpostId);
        yield* call({ _tag: "PinQuest", isPinned: true, missionId: quest.missionId });
        yield* archiveOutpost(outpostId);
        const whileArchived = yield* pinnedQuestAt(quest.missionId, true);
        yield* restoreOutpost(outpostId);
        expect(whileArchived).toBeNull();
        expect(yield* pinnedQuestAt(quest.missionId)).not.toBeNull();
      }),
    ),
  );

  it.live("shows the Pin again once the Realm it was archived with is restored", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const quest = yield* makeQuest(pro.id, null);
        yield* call({ _tag: "PinQuest", isPinned: true, missionId: quest.missionId });
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const whileArchived = yield* pinnedQuestAt(quest.missionId, true);
        yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        expect(whileArchived).toBeNull();
        expect(yield* pinnedQuestAt(quest.missionId)).not.toBeNull();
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
