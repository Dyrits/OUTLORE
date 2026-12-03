import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, MissionId, type RealmId, WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { ensureCompanionThread } from "../../src/work/companionThreads.ts";
import { readQuestPlacement } from "../../src/work/questPlacement.ts";
import { approvedCall, guildmaster } from "../fixtures/guildmaster.ts";
import { call, startMission, withService } from "../fixtures/service.ts";
import { setUp } from "../fixtures/workspaces.ts";

// Where a quest and an Outpost are placed (realm-workspaces, Quests and Outposts): a quest is in its Outpost's Realm, or in
// the Borderlands of the Realm it was started for, and never moves between Realms.

const makeRealm = (name: string) =>
  call({
    _tag: "CreateRealm",
    crest: { emblem: "shield", hue: 210 },
    look: "Dark",
    name,
    theme: { _tag: "Classic", name: "TokyoNight" },
  });

const makeOutpost = (name: string, realmId: RealmId) =>
  Effect.gen(function* () {
    yield* call({ _tag: "CreateOutpost", name, path: null, realmId });
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ id: WorkspaceId }>`SELECT id FROM workspaces WHERE name = ${name}`;
    if (row === undefined) return yield* Effect.die("The outpost was not made.");
    return row.id;
  });

const readQuestRealm = (missionId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ realmId: RealmId }>`SELECT realm_id AS realmId FROM missions WHERE id = ${missionId}`;
    return row?.realmId ?? null;
  });

const readOutpostRealm = (name: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ realmId: RealmId }>`SELECT realm_id AS realmId FROM workspaces WHERE name = ${name}`;
    return row?.realmId ?? null;
  });

/** The quests whose Realm differs from the Realm of the Outpost their top thread is in. */
const listMisplacedQuests = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ id: string }>`
    SELECT m.id FROM missions m
      JOIN threads top ON top.id = m.top_thread_id
      JOIN workspaces w ON w.id = top.workspace_id
    WHERE m.realm_id != w.realm_id`;
  return rows.map((row) => row.id);
});

describe("starting a quest in a Realm", () => {
  it.live("places an empty Borderlands quest in the Realm it was started for", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const started = yield* call({ _tag: "StartEmptyQuest", outpostId: null, realmId: pro.id, requestId: "one" });
        expect(yield* readQuestRealm(started.missionId)).toBe(pro.id);
        expect(yield* readQuestPlacement(started.missionId)).toEqual({ outpostId: null, realmId: pro.id });
      }),
    ),
  );

  it.live("places a quest started with a first message in the Realm it was started for", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const started = yield* startMission({ realmId: pro.id, text: "Hello" });
        expect(yield* readQuestRealm(started.missionId)).toBe(pro.id);
      }),
    ),
  );

  it.live("places a quest started with no Realm in the default Realm", () =>
    withService(
      Effect.gen(function* () {
        yield* makeRealm("Pro");
        const started = yield* call({ _tag: "StartEmptyQuest", outpostId: null, requestId: "one" });
        expect(yield* readQuestRealm(started.missionId)).toBe(defaultRealmId);
      }),
    ),
  );

  it.live("makes the Outpost of a chosen new folder in the Realm the quest was started for", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      const started = yield* startMission({ realmId: pro.id, text: "Hello", workspacePath: `${home}/app` });
      expect(yield* readOutpostRealm("app")).toBe(pro.id);
      expect(yield* readQuestRealm(started.missionId)).toBe(pro.id);
    }).pipe(Effect.provide(layer));
  });

  it.live("keeps a quest started in an Outpost in the Realm of that Outpost", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost("work", pro.id);
        const started = yield* call({ _tag: "StartEmptyQuest", outpostId, requestId: "one" });
        expect(yield* readQuestRealm(started.missionId)).toBe(pro.id);
        expect(yield* listMisplacedQuests).toEqual([]);
      }),
    ),
  );

  it.live("refuses a quest started in an Outpost with the id of another Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost("work", pro.id);
        const failure = yield* call({
          _tag: "StartEmptyQuest",
          outpostId,
          realmId: defaultRealmId,
          requestId: "one",
        }).pipe(Effect.flip);
        expect(failure.message).toContain("Realm");
      }),
    ),
  );

  it.live("refuses a quest started in an archived Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        yield* makeOutpost("work", pro.id);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        const failure = yield* call({
          _tag: "StartEmptyQuest",
          outpostId: null,
          realmId: pro.id,
          requestId: "one",
        }).pipe(Effect.flip);
        expect(failure.message).toContain("not found");
      }),
    ),
  );
});

describe("making an Outpost in a Realm", () => {
  it.live("places an Outpost made for a Realm in that Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        yield* call({ _tag: "CreateOutpost", name: "work", path: null, realmId: pro.id });
        expect(yield* readOutpostRealm("work")).toBe(pro.id);
      }),
    ),
  );

  it.live("places an Outpost made for a Realm and answered with its outcome in that Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outcome = yield* call({
          _tag: "CreateOutpost",
          name: "work",
          path: null,
          realmId: pro.id,
          shouldAnswerOutcome: true,
        });
        expect(outcome).toEqual({ _tag: "Created" });
        expect(yield* readOutpostRealm("work")).toBe(pro.id);
      }),
    ),
  );

  it.live("places a repository Outpost made for a Realm in that Realm", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      yield* call({
        _tag: "CreateRepositoryOutpost",
        allowDuplicateName: false,
        name: "Garden",
        parent: home,
        realmId: pro.id,
        source: { _tag: "Project" },
      });
      expect(yield* readOutpostRealm("garden")).toBe(pro.id);
    }).pipe(Effect.provide(layer));
  });

  it.live("places an Outpost made by Chronicler in the Realm of the Outpost it speaks for", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost("work", pro.id);
        const place = yield* call({ _tag: "ReadGuildmaster", channelId: outpostId });
        yield* approvedCall(place, "create_outpost", { name: "Ideas" });
        expect(yield* readOutpostRealm("ideas")).toBe(pro.id);
      }),
    ),
  );

  it.live("places an Outpost made by Chronicler in the default Realm when it speaks for the Borderlands", () =>
    withService(
      Effect.gen(function* () {
        yield* makeRealm("Pro");
        const place = yield* guildmaster;
        yield* approvedCall(place, "create_outpost", { name: "Ideas" });
        expect(yield* readOutpostRealm("ideas")).toBe(defaultRealmId);
      }),
    ),
  );
});

describe("moving a quest between Outposts", () => {
  it.live("refuses a move into an Outpost of another Realm and leaves the quest where it was", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const home = yield* makeOutpost("home", defaultRealmId);
        const work = yield* makeOutpost("work", pro.id);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: home, requestId: "one" });
        const failure = yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: work }).pipe(
          Effect.flip,
        );
        expect(failure.message).toContain("Realm");
        expect(yield* readQuestPlacement(quest.missionId)).toEqual({ outpostId: home, realmId: defaultRealmId });
      }),
    ),
  );

  it.live("refuses a move of a Borderlands quest into an Outpost of another Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const work = yield* makeOutpost("work", pro.id);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: null, requestId: "one" });
        const failure = yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: work }).pipe(
          Effect.flip,
        );
        expect(failure.message).toContain("Realm");
        expect(yield* readQuestRealm(quest.missionId)).toBe(defaultRealmId);
      }),
    ),
  );

  it.live("moves a quest between two Outposts of its Realm", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const first = yield* makeOutpost("first", pro.id);
        const second = yield* makeOutpost("second", pro.id);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: first, requestId: "one" });
        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: second });
        expect(yield* readQuestPlacement(quest.missionId)).toEqual({ outpostId: second, realmId: pro.id });
        expect(yield* listMisplacedQuests).toEqual([]);
      }),
    ),
  );

  it.live("keeps the Realm of a quest moved to the Borderlands", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const work = yield* makeOutpost("work", pro.id);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: work, requestId: "one" });
        yield* call({ _tag: "MoveQuest", missionId: quest.missionId, outpostId: null });
        expect(yield* readQuestPlacement(quest.missionId)).toEqual({ outpostId: null, realmId: pro.id });
      }),
    ),
  );

  it.live("refuses an unknown Outpost without changing the quest", () =>
    withService(
      Effect.gen(function* () {
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: null, requestId: "one" });
        const failure = yield* call({
          _tag: "MoveQuest",
          missionId: quest.missionId,
          outpostId: WorkspaceId.make("missing"),
        }).pipe(Effect.flip);
        expect(failure.message).toContain("outpost");
        expect(yield* readQuestRealm(quest.missionId)).toBe(defaultRealmId);
      }),
    ),
  );
});

describe("reading where a quest is", () => {
  it.live("reads no placement for a quest that does not exist", () =>
    withService(
      Effect.gen(function* () {
        expect(yield* readQuestPlacement(MissionId.make("missing"))).toBeNull();
      }),
    ),
  );
});

describe("keeping a quest in the Realm of its Outpost", () => {
  it.live("gives a Companion's hidden quest the Realm of the conversation it answers in", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const work = yield* makeOutpost("work", pro.id);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: work, requestId: "one" });
        const companion = yield* ensureCompanionThread(quest.threadId, {
          accountId: null,
          harness: "codex",
          model: "gpt-5",
        });
        expect(yield* readQuestRealm(companion.missionId)).toBe(pro.id);
        expect(yield* listMisplacedQuests).toEqual([]);
      }),
    ),
  );

  it.live("gives a Companion's hidden quest in the Borderlands the Realm of its conversation", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: null, realmId: pro.id, requestId: "one" });
        const companion = yield* ensureCompanionThread(quest.threadId, {
          accountId: null,
          harness: "codex",
          model: "gpt-5",
        });
        expect(yield* readQuestRealm(companion.missionId)).toBe(pro.id);
      }),
    ),
  );

  it.live("keeps every quest in the Realm of its Outpost after the Realm is archived and restored", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const work = yield* makeOutpost("work", pro.id);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: work, requestId: "one" });
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        expect(yield* listMisplacedQuests).toEqual([]);
        yield* call({ _tag: "RestoreRealm", realmId: pro.id });
        expect(yield* listMisplacedQuests).toEqual([]);
        expect(yield* readQuestPlacement(quest.missionId)).toEqual({ outpostId: work, realmId: pro.id });
      }),
    ),
  );

  it.live("keeps the Realm of a quest whose Outpost is archived and restored", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const work = yield* makeOutpost("work", pro.id);
        const quest = yield* call({ _tag: "StartEmptyQuest", outpostId: work, requestId: "one" });
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: work });
        yield* call({ _tag: "ArchiveOutpost", snapshot: preview.snapshot, workspaceId: work });
        expect(yield* readQuestRealm(quest.missionId)).toBe(pro.id);
        const [saved] = yield* call({ _tag: "ListArchivedOutposts" });
        if (saved === undefined) return yield* Effect.die("No archived outpost");
        yield* call({
          _tag: "RestoreOutpost",
          appearance: null,
          shouldStartAfresh: false,
          snapshot: saved.snapshot,
          workspaceId: work,
        });
        expect(yield* readQuestPlacement(quest.missionId)).toEqual({ outpostId: work, realmId: pro.id });
        expect(yield* listMisplacedQuests).toEqual([]);
      }),
    ),
  );
});

describe("listing archived Outposts", () => {
  it.live("names the Realm of each archived Outpost, so the Archive can show one Realm's", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const outpostId = yield* makeOutpost("work", pro.id);
        const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId: outpostId });
        yield* call({ _tag: "ArchiveOutpost", movedQuestIds: [], snapshot: preview.snapshot, workspaceId: outpostId });
        const [archived] = yield* call({ _tag: "ListArchivedOutposts" });
        expect(archived?.outpost.realmId).toBe(pro.id);
      }),
    ),
  );
});
