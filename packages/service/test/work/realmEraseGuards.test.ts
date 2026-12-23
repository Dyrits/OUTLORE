import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MissionId, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid } from "../../src/core/index.ts";
import { deleteQuests } from "../../src/work/deleting.ts";
import { recoverThreadStates } from "../../src/work/lifecycle.ts";
import { requireSameArchive } from "../../src/work/realmLifecycle.ts";
import { listArchivedRealms } from "../../src/work/realms.ts";
import { closeConversation } from "../fixtures/guildmaster.ts";
import { eraseArchivedRealm, makeQuest, makeRealm, startWork } from "../fixtures/realms.ts";
import { call, read, send, settle, withService } from "../fixtures/service.ts";

// What an erase may not touch (realm-workspaces, Deleting and archiving a Realm): a Realm that was restored meanwhile, and
// the Chronicler conversations that belong to the host rather than to one Realm.

const readArchivedAt = (realmId: RealmId) =>
  listArchivedRealms.pipe(Effect.map((realms) => realms.find((realm) => realm.id === realmId)?.archivedAt ?? null));

const readQuestRealm = (missionId: MissionId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ realmId: string }>`SELECT realm_id AS realmId FROM missions WHERE id = ${missionId}`;
    return row?.realmId ?? null;
  });

describe("erasing a Realm while it could be restored", () => {
  it.live("stops nothing when the erase is refused as it starts", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const quest = yield* makeQuest(pro.id, null);
        const errand = yield* startWork(quest);
        const failure = yield* deleteQuests([quest.missionId], Effect.void, invalid("Refused.")).pipe(Effect.flip);
        expect(failure.message).toBe("Refused.");
        expect((yield* read(quest.missionId, errand.threadId)).thread.state).toBe("Underway");
      }),
    ),
  );

  it.live("refuses a restore while something in the Realm is being erased, until startup recovery frees it", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const quest = yield* makeQuest(pro.id, null);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        yield* sql`UPDATE threads SET is_deleting = 1 WHERE id = ${quest.threadId}`;
        const failure = yield* call({ _tag: "RestoreRealm", realmId: pro.id }).pipe(Effect.flip);
        expect(failure.message).toContain("being erased");
        yield* recoverThreadStates;
        yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        expect(yield* readArchivedAt(pro.id)).toBe(null);
      }),
    ),
  );

  it.live("refuses an erase meant for an earlier archive of the Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        yield* makeQuest(pro.id, null);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const first = yield* readArchivedAt(pro.id);
        if (first === null) return yield* Effect.die("The Realm was not archived.");
        yield* requireSameArchive(pro.id, first);
        yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        yield* Effect.sleep("5 millis");
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const failure = yield* requireSameArchive(pro.id, first).pipe(Effect.flip);
        expect(failure.message).toContain("restored");
      }),
    ),
  );
});

describe("asking to erase a Realm", () => {
  const archiveWithQuest = Effect.gen(function* () {
    const pro = yield* makeRealm("Pro");
    const quest = yield* makeQuest(pro.id, null);
    yield* call({ _tag: "DeleteRealm", realmId: pro.id });
    const archivedAt = yield* readArchivedAt(pro.id);
    if (archivedAt === null) return yield* Effect.die("The Realm was not archived.");
    return { archivedAt, pro, quest };
  });

  it.live("refuses a request made for an earlier archive of the Realm", () =>
    withService(
      Effect.gen(function* () {
        const { archivedAt, pro } = yield* archiveWithQuest;
        yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        yield* Effect.sleep("5 millis");
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const failure = yield* call({ _tag: "EraseRealm", archivedAt, realmId: pro.id }).pipe(Effect.flip);
        expect(failure.message).toContain("archived again");
        expect(yield* readArchivedAt(pro.id)).not.toBe(null);
      }),
    ),
  );

  it.live("refuses a second erase while one is running, and leaves the first one's claim in place", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { archivedAt, pro, quest } = yield* archiveWithQuest;
        yield* sql`UPDATE threads SET is_deleting = 1 WHERE id = ${quest.threadId}`;
        const failure = yield* call({ _tag: "EraseRealm", archivedAt, realmId: pro.id }).pipe(Effect.flip);
        expect(failure.message).toContain("already being erased");
        const [thread] = yield* sql<{ isDeleting: number }>`
          SELECT is_deleting AS isDeleting FROM threads WHERE id = ${quest.threadId}`;
        expect(thread?.isDeleting).toBe(1);
      }),
    ),
  );
});

describe("the host's Chronicler when its Realm goes", () => {
  const openHostChroniclers = Effect.gen(function* () {
    const global = yield* call({ _tag: "ReadGuildmaster", channelId: null });
    yield* send(global.threadId, "Remember this");
    yield* settle(global.missionId, (detail) => detail.thread.state === "Resting" && detail.messages.length === 2);
    yield* closeConversation(global.missionId);
    const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null });
    return { borderlands, global };
  });

  it.live(
    "moves to another Realm and survives the erasing of the Realm it was filed under, while that Realm's Borderlands is erased with it",
    () =>
      withService(
        Effect.gen(function* () {
          const pro = yield* makeRealm("Pro");
          const { borderlands, global } = yield* openHostChroniclers;
          yield* makeQuest(defaultRealmId, null);
          yield* call({ _tag: "DeleteRealm", realmId: defaultRealmId });
          expect(yield* readQuestRealm(global.missionId)).toBe(pro.id);
          expect(yield* readQuestRealm(borderlands.missionId)).toBe(defaultRealmId);
          yield* eraseArchivedRealm(defaultRealmId);
          expect((yield* read(global.missionId)).messages).toHaveLength(2);
          expect(yield* readQuestRealm(borderlands.missionId)).toBeNull();
        }),
      ),
  );

  it.live("does not count as content: a Realm holding nothing else is deleted at once", () =>
    withService(
      Effect.gen(function* () {
        yield* makeRealm("Pro");
        const { global } = yield* openHostChroniclers;
        yield* call({ _tag: "DeleteRealm", realmId: defaultRealmId });
        expect(yield* listArchivedRealms).toEqual([]);
        expect((yield* read(global.missionId)).messages).toHaveLength(2);
      }),
    ),
  );

  it.live("archives a Realm whose Borderlands conversation holds a message", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const proBorderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: pro.id });
        yield* send(proBorderlands.threadId, "Keep this Borderlands note");
        yield* settle(
          proBorderlands.missionId,
          (detail) => detail.thread.state === "Resting" && detail.messages.length === 2,
        );
        const preview = yield* call({ _tag: "PreviewRealmDelete", realmId: pro.id });
        expect(preview.borderlandsMessageCount).toBe(2);
        yield* call({ _tag: "DeleteRealm", counts: preview, realmId: pro.id });
        expect((yield* listArchivedRealms).map((realm) => realm.id)).toEqual([pro.id]);
      }),
    ),
  );

  it.live("is not erased even when it is still filed under the archived Realm", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const { global } = yield* openHostChroniclers;
        yield* makeQuest(defaultRealmId, null);
        yield* call({ _tag: "DeleteRealm", realmId: defaultRealmId });
        yield* sql`UPDATE missions SET realm_id = ${defaultRealmId} WHERE id = ${global.missionId}`;
        yield* eraseArchivedRealm(defaultRealmId);
        expect(yield* readQuestRealm(global.missionId)).toBe(pro.id);
        expect((yield* read(global.missionId)).messages).toHaveLength(2);
      }),
    ),
  );
});
