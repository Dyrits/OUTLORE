import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MissionId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { deleteRealm, previewRealmDelete } from "../../src/work/realmLifecycle.ts";
import { listArchivedRealms, listRealms } from "../../src/work/realms.ts";
import { admitTurn } from "../../src/work/turnAdmission.ts";
import { journalOf, listBoard, makeOutpost, makeQuest, makeRealm, startWork } from "../fixtures/realms.ts";
import { call, read, send, settle, withService } from "../fixtures/service.ts";

const endingOf = (missionId: MissionId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ ending: string | null }>`SELECT ending FROM missions WHERE id = ${missionId}`;
    return row?.ending ?? null;
  });

const archivedAtOf = (outpostId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{
      archivedAt: number | null;
    }>`SELECT archived_at AS archivedAt FROM workspaces WHERE id = ${outpostId}`;
    return row?.archivedAt ?? null;
  });

const markDone = (missionId: MissionId) =>
  Effect.gen(function* () {
    const preview = yield* call({ _tag: "PreviewEnding", ending: "Fulfilled", missionId });
    yield* call({ _tag: "EndMission", ending: "Fulfilled", missionId, snapshot: preview.snapshot });
  });

describe("deleting a Realm", () => {
  it.live("refuses the last active Realm", () =>
    withService(
      Effect.gen(function* () {
        const failure = yield* call({ _tag: "DeleteRealm", realmId: defaultRealmId }).pipe(Effect.flip);
        expect(failure.message).toContain("last Realm");
      }),
    ),
  );

  it.live("deletes a Realm that holds nothing at once, without archiving it", () =>
    withService(
      Effect.gen(function* () {
        const empty = yield* makeRealm("Empty");
        yield* call({ _tag: "DeleteRealm", realmId: empty.id });
        expect((yield* listRealms).map((realm) => realm.id)).toEqual([defaultRealmId]);
        expect(yield* listArchivedRealms).toEqual([]);
      }),
    ),
  );

  it.live("previews the Outposts, quests and lore the Realm holds", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        yield* makeQuest(pro.id, outpostId);
        yield* sql`INSERT INTO intels (id, scope, realm_id, text, saved_at, updated_at) VALUES ('lore-1', 'Realm', ${pro.id}, 'Use strict types', 1, 1)`;
        expect(yield* previewRealmDelete(pro.id)).toEqual({
          borderlandsMessageCount: 0,
          loreCount: 1,
          outpostCount: 1,
          questCount: 1,
        });
      }),
    ),
  );

  it.live("previews a Ritual, an archived quest and an archived Outpost as content the Realm holds", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const ritual = yield* call({
          _tag: "CreateRitual",
          fallbacks: [],
          instruction: "runner",
          primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
          requestId: crypto.randomUUID(),
          schedule: { _tag: "Hourly", hours: 1 },
          title: "Digest",
          workspacePath: null,
        });
        yield* sql`UPDATE missions SET realm_id = ${pro.id} WHERE id = ${ritual.missionId}`;
        expect(yield* previewRealmDelete(pro.id)).toEqual({
          borderlandsMessageCount: 0,
          loreCount: 0,
          outpostCount: 0,
          questCount: 1,
        });
        const quest = yield* makeQuest(pro.id, null);
        yield* sql`UPDATE missions SET ending = 'Archived' WHERE id = ${quest.missionId}`;
        expect(yield* previewRealmDelete(pro.id)).toEqual({
          borderlandsMessageCount: 0,
          loreCount: 0,
          outpostCount: 0,
          questCount: 2,
        });
        const outpostId = yield* makeOutpost(pro.id, "api");
        const outpostPreview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpostId });
        yield* call({ _tag: "ArchiveOutpost", snapshot: outpostPreview.snapshot, workspaceId: outpostId });
        expect((yield* previewRealmDelete(pro.id)).outpostCount).toBe(1);
      }),
    ),
  );

  it.live("refuses a delete whose confirmed counts no longer match what the Realm holds", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const confirmed = yield* previewRealmDelete(pro.id);
        yield* makeQuest(pro.id, null);
        const failure = yield* call({ _tag: "DeleteRealm", counts: confirmed, realmId: pro.id }).pipe(Effect.flip);
        expect(failure.kind).toBe("StaleVersion");
        expect((yield* listRealms).map((realm) => realm.id)).toContain(pro.id);
        expect(yield* listArchivedRealms).toEqual([]);
      }),
    ),
  );

  it.live("deletes a Realm whose confirmed counts still match", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        yield* makeQuest(pro.id, null);
        const confirmed = yield* previewRealmDelete(pro.id);
        yield* call({ _tag: "DeleteRealm", counts: confirmed, realmId: pro.id });
        expect((yield* listArchivedRealms).map((realm) => realm.id)).toEqual([pro.id]);
      }),
    ),
  );

  it.live("archives a Realm that holds only an archived Outpost with no quest", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpostId });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpostId });
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        expect((yield* listArchivedRealms).map((realm) => realm.id)).toEqual([pro.id]);
        expect(yield* archivedAtOf(outpostId)).not.toBeNull();
      }),
    ),
  );

  it.live("archives a Realm that holds only a hidden Companion quest", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id, is_companion) VALUES ('companion-quest', 'companion-thread', 'Companion', 1, 1, ${pro.id}, 1)`;
        yield* sql`INSERT INTO threads (id, mission_id, state, title) VALUES ('companion-thread', 'companion-quest', 'Resting', 'Companion')`;
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        expect((yield* listArchivedRealms).map((realm) => realm.id)).toEqual([pro.id]);
      }),
    ),
  );
});

describe("archiving a Realm", () => {
  it.live("halts the running threads of its Outposts and Borderlands and returns their turns to cancel", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        const inOutpost = yield* makeQuest(pro.id, outpostId);
        const inBorderlands = yield* makeQuest(pro.id, null);
        const outpostErrand = yield* startWork(inOutpost);
        const borderlandsErrand = yield* startWork(inBorderlands);
        const done = yield* deleteRealm(pro.id, null);
        expect([...done.followUps.turnsToCancel].sort()).toEqual(
          [outpostErrand.threadId, borderlandsErrand.threadId].sort(),
        );
        expect((yield* read(inOutpost.missionId, outpostErrand.threadId)).thread.state).toBe("Stopped");
        expect((yield* read(inBorderlands.missionId, borderlandsErrand.threadId)).thread.state).toBe("Stopped");
      }),
    ),
  );

  it.live("halts running Companion threads of the Realm and returns their turns to cancel", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id, is_companion)
          VALUES ('companion-quest', 'companion-thread', 'Companion', 1, 1, ${pro.id}, 1)`;
        yield* sql`INSERT INTO threads (id, mission_id, state, title)
          VALUES ('companion-thread', 'companion-quest', 'Underway', 'Companion')`;
        const done = yield* deleteRealm(pro.id, null);
        expect(done.followUps.turnsToCancel).toContain("companion-thread");
        const [thread] = yield* sql<{ state: string }>`SELECT state FROM threads WHERE id = 'companion-thread'`;
        expect(thread?.state).toBe("Stopped");
      }),
    ),
  );

  it.live("archives the Outposts and the Borderlands quests and writes a journal line on each quest", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        const inOutpost = yield* makeQuest(pro.id, outpostId);
        const inBorderlands = yield* makeQuest(pro.id, null);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        expect(yield* archivedAtOf(outpostId)).not.toBeNull();
        expect(yield* endingOf(inOutpost.missionId)).toBe("Archived");
        expect(yield* endingOf(inBorderlands.missionId)).toBe("Archived");
        expect(yield* journalOf(inBorderlands.missionId)).toContain("Archived by the user");
        expect(yield* journalOf(inOutpost.missionId)).toContain("Archived by the user");
      }),
    ),
  );

  it.live("keeps a quest that is only marked done as it was, with the time it was done", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const quest = yield* makeQuest(pro.id, null);
        yield* markDone(quest.missionId);
        const [before] = yield* sql<{
          doneAt: number | null;
        }>`SELECT done_at AS doneAt FROM missions WHERE id = ${quest.missionId}`;
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const [archived] = yield* sql<{
          doneAt: number | null;
        }>`SELECT done_at AS doneAt FROM missions WHERE id = ${quest.missionId}`;
        expect(before?.doneAt).not.toBeNull();
        expect(archived?.doneAt).toBe(before?.doneAt);
      }),
    ),
  );

  it.live("switches a Borderlands Ritual off and keeps it in the Rituals", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const ritual = yield* call({
          _tag: "CreateRitual",
          fallbacks: [],
          instruction: "runner",
          primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
          requestId: crypto.randomUUID(),
          schedule: { _tag: "Hourly", hours: 1 },
          title: "Digest",
          workspacePath: null,
        });
        yield* sql`UPDATE missions SET realm_id = ${pro.id} WHERE id = ${ritual.missionId}`;
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const [row] = yield* sql<{
          isOn: number;
          nextRunAt: number | null;
        }>`SELECT is_on AS isOn, next_run_at AS nextRunAt FROM rituals WHERE mission_id = ${ritual.missionId}`;
        expect(row).toEqual({ isOn: 0, nextRunAt: null });
        expect(yield* endingOf(ritual.missionId)).toBeNull();
      }),
    ),
  );

  it.live("keeps an Outpost and a quest archived earlier archived through archive and restore", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpostId });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: outpostId });
        const early = yield* makeQuest(pro.id, null);
        yield* send(early.threadId, "Keep this quest archived");
        yield* settle(early.missionId, (detail) => detail.thread.state === "Resting" && detail.messages.length === 2);
        const ending = yield* call({ _tag: "PreviewEnding", ending: "Archived", missionId: early.missionId });
        yield* call({ _tag: "EndMission", ending: "Archived", missionId: early.missionId, snapshot: ending.snapshot });
        const archivedEarly = yield* archivedAtOf(outpostId);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        expect(yield* archivedAtOf(outpostId)).toBe(archivedEarly);
        expect(yield* endingOf(early.missionId)).toBe("Archived");
      }),
    ),
  );
});

describe("restoring a Realm", () => {
  it.live("brings back its Outposts and quests as they stood and writes a journal line on each quest", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        const inOutpost = yield* makeQuest(pro.id, outpostId);
        const doneQuest = yield* makeQuest(pro.id, null);
        yield* markDone(doneQuest.missionId);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const restored = yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        expect(restored.archivedAt).toBeNull();
        expect(yield* archivedAtOf(outpostId)).toBeNull();
        expect(yield* endingOf(inOutpost.missionId)).toBeNull();
        expect(yield* endingOf(doneQuest.missionId)).toBe("Fulfilled");
        expect(yield* journalOf(doneQuest.missionId)).toContain("Reopened with the Realm by the user");
        expect((yield* listBoard()).missions.map((mission) => mission.id)).toContain(inOutpost.missionId);
      }),
    ),
  );

  it.live("renames the Realm when the name it had is taken", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        yield* makeQuest(pro.id, null);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        yield* makeRealm("Pro");
        const refused = yield* call({ _tag: "RestoreRealm", realmId: pro.id }).pipe(Effect.flip);
        const restored = yield* call({ _tag: "RestoreRealm", name: "Pro again", realmId: pro.id });
        expect(refused.message).toContain("already exists");
        expect(restored.name).toBe("Pro again");
      }),
    ),
  );

  it.live("restores its Outposts even when another active Outpost reused the same name", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        yield* makeQuest(pro.id, outpostId);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        yield* makeOutpost(defaultRealmId, "api");
        const restored = yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        expect(restored.archivedAt).toBeNull();
        expect(yield* archivedAtOf(outpostId)).toBeNull();
      }),
    ),
  );

  it.live("refuses restoring one of its Outposts alone and points to the Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        yield* makeQuest(pro.id, outpostId);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpostId });
        const failure = yield* call({
          _tag: "RestoreOutpost",
          appearance: null,
          shouldStartAfresh: false,
          snapshot: preview.snapshot,
          workspaceId: outpostId,
        }).pipe(Effect.flip);
        expect(failure.message).toContain("Restore the Realm");
      }),
    ),
  );

  it.live("keeps its Outposts out of the list of archived Outposts", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost(pro.id, "api");
        yield* makeQuest(pro.id, outpostId);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        expect(yield* call({ _tag: "ListArchivedOutposts" })).toEqual([]);
      }),
    ),
  );

  it.live("refuses reopening one of its quests alone", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const quest = yield* makeQuest(pro.id, null);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const failure = yield* call({ _tag: "ReopenMission", missionId: quest.missionId }).pipe(Effect.flip);
        expect(failure.message).toContain("Restore the Realm");
      }),
    ),
  );

  it.live("deletes an empty Realm whose Borderlands channel recorded a default budget event", () =>
    withService(
      Effect.gen(function* () {
        const settings = yield* call({ _tag: "ReadSettings" });
        yield* call({
          _tag: "UpdateSettings",
          settings: { ...settings, defaultMissionBudget: { cost: 5, tokens: null } },
        });
        const pro = yield* makeRealm("Pro");
        yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: pro.id });
        const preview = yield* previewRealmDelete(pro.id);
        expect(preview).toEqual({ borderlandsMessageCount: 0, loreCount: 0, outpostCount: 0, questCount: 0 });
        yield* deleteRealm(pro.id, preview);
        expect((yield* listRealms).map((realm) => realm.id)).not.toContain(pro.id);
      }),
    ),
  );

  it.live("refuses turn admission for a Borderlands thread once its Realm is archived", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: pro.id });
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-pending-borderlands', ${borderlands.missionId}, ${borderlands.threadId}, 'user', 'Pending', 1, 1000, 0)`;
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        expect(yield* admitTurn(borderlands.threadId)).toBeNull();
      }),
    ),
  );
});
