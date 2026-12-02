import { describe, expect, it } from "@effect/vitest";
import {
  type ConnectorChoiceLevel,
  type ConnectorSwitchLevel,
  defaultRealmId,
  RealmId,
  type ThreadId,
} from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { install, inWorld, untilIdle } from "../fixtures/connectorWorld.ts";
import { listToolNames } from "../fixtures/mcp.ts";
import { call, startMission } from "../fixtures/service.ts";
import { folderIn } from "../work/guildmasterHelpers.ts";

const switchOf = (level: ConnectorSwitchLevel, choice: "On" | "Off" | "Reset") =>
  call({ _tag: "SetConnectorSwitch", choice, connectorId: "calendar", level });

const choiceAt = (level: ConnectorChoiceLevel) =>
  call({ _tag: "ReadConnectorChoices", level }).pipe(
    Effect.map((cards) => cards.find((card) => card.connectorId === "calendar")),
  );

/** Whether the quest's thread is given the Calendar connector's tools. */
const hasCalendar = (threadId: ThreadId) =>
  listToolNames(threadId).pipe(Effect.map((names) => names.includes("calendar__list-events")));

/** A second Realm next to the default one. */
const createWorkRealm = call({
  _tag: "CreateRealm",
  crest: { emblem: "shield", hue: 220 },
  look: "Dark",
  name: "Work",
  theme: { _tag: "Classic", name: "Flexoki" },
}).pipe(Effect.map((realm) => realm.id));

/** A quest in no outpost, in the given Realm, waiting for its first turn to end. */
const borderlandsQuestIn = (realmId: RealmId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const started = yield* startMission({ text: "Hello" });
    yield* untilIdle(started.missionId);
    yield* sql`UPDATE missions SET realm_id = ${realmId} WHERE id = ${started.missionId}`;
    return started;
  });

/** A quest in a new outpost of the given Realm, waiting for its first turn to end. */
const outpostQuestIn = (directory: string, name: string, realmId: RealmId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const started = yield* startMission({ text: "Hello", workspacePath: folderIn(directory, name) });
    const detail = yield* untilIdle(started.missionId);
    const outpostId = detail.mission.workspaceId;
    if (outpostId === null) throw new Error("Expected a quest in an outpost");
    yield* sql`UPDATE workspaces SET realm_id = ${realmId} WHERE id = ${outpostId}`;
    yield* sql`UPDATE missions SET realm_id = ${realmId} WHERE id = ${started.missionId}`;
    return { ...started, outpostId };
  });

describe("choosing a connector for a Realm", () => {
  it.live("turns a connector off for the quests of that Realm and leaves another Realm's quests with it", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const home = yield* outpostQuestIn(world.directory, "home", defaultRealmId);
        const job = yield* outpostQuestIn(world.directory, "job", work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        expect([yield* hasCalendar(home.threadId), yield* hasCalendar(job.threadId)]).toEqual([true, false]);
      }),
    ),
  );

  it.live("keeps a connector on in a Realm that chose On while another Realm chose nothing", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const home = yield* outpostQuestIn(world.directory, "home", defaultRealmId);
        const job = yield* outpostQuestIn(world.directory, "job", work);
        yield* switchOf({ _tag: "Realm", realmId: defaultRealmId }, "On");
        expect([yield* hasCalendar(home.threadId), yield* hasCalendar(job.threadId)]).toEqual([true, true]);
        expect(yield* choiceAt({ _tag: "Realm", realmId: defaultRealmId })).toMatchObject({ choice: "On" });
        expect(yield* choiceAt({ _tag: "Realm", realmId: work })).toMatchObject({ choice: null, inherited: "On" });
      }),
    ),
  );

  it.live("lets an outpost's On beat its Realm's Off", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const job = yield* outpostQuestIn(world.directory, "job", work);
        const other = yield* outpostQuestIn(world.directory, "other", work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        yield* switchOf({ _tag: "Outpost", outpostId: job.outpostId }, "On");
        expect([yield* hasCalendar(job.threadId), yield* hasCalendar(other.threadId)]).toEqual([true, false]);
      }),
    ),
  );

  it.live("lets a quest's own On beat its Realm's Off", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const job = yield* outpostQuestIn(world.directory, "job", work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        yield* switchOf({ _tag: "Quest", missionId: job.missionId }, "On");
        expect(yield* hasCalendar(job.threadId)).toBe(true);
      }),
    ),
  );

  it.live("gives the connector back to the Realm's quests after a Reset", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const job = yield* outpostQuestIn(world.directory, "job", work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        expect(yield* hasCalendar(job.threadId)).toBe(false);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Reset");
        expect(yield* hasCalendar(job.threadId)).toBe(true);
      }),
    ),
  );

  it.live("refuses a choice for a Realm that does not exist", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const refused = yield* Effect.flip(switchOf({ _tag: "Realm", realmId: RealmId.make("nowhere") }, "Off"));
        expect(refused).toMatchObject({ kind: "NotFound", message: "No such Realm." });
      }),
    ),
  );
});

describe("choosing a connector for a Realm's Borderlands", () => {
  it.live("keeps one Realm's Borderlands Off from reaching another Realm's Borderlands quests", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const home = yield* borderlandsQuestIn(defaultRealmId);
        const job = yield* borderlandsQuestIn(work);
        yield* switchOf({ _tag: "Borderlands", realmId: defaultRealmId }, "Off");
        expect([yield* hasCalendar(home.threadId), yield* hasCalendar(job.threadId)]).toEqual([false, true]);
      }),
    ),
  );

  it.live("keeps another Realm's Borderlands On from lifting this Realm's Off", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const job = yield* borderlandsQuestIn(work);
        yield* switchOf({ _tag: "Borderlands", realmId: defaultRealmId }, "On");
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        expect(yield* hasCalendar(job.threadId)).toBe(false);
      }),
    ),
  );

  it.live("lets a Realm's Borderlands On beat that Realm's Off for a quest in no outpost only", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const free = yield* borderlandsQuestIn(work);
        const job = yield* outpostQuestIn(world.directory, "job", work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        yield* switchOf({ _tag: "Borderlands", realmId: work }, "On");
        expect([yield* hasCalendar(free.threadId), yield* hasCalendar(job.threadId)]).toEqual([true, false]);
      }),
    ),
  );

  it.live("refuses a Borderlands choice for a Realm that does not exist", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const refused = yield* Effect.flip(switchOf({ _tag: "Borderlands", realmId: RealmId.make("nowhere") }, "Off"));
        expect(refused).toMatchObject({ kind: "NotFound", message: "No such Realm." });
      }),
    ),
  );

  it.live("stores one Borderlands choice per Realm", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        yield* switchOf({ _tag: "Borderlands", realmId: defaultRealmId }, "Off");
        yield* switchOf({ _tag: "Borderlands", realmId: work }, "On");
        expect(yield* choiceAt({ _tag: "Borderlands", realmId: defaultRealmId })).toMatchObject({ choice: "Off" });
        expect(yield* choiceAt({ _tag: "Borderlands", realmId: work })).toMatchObject({ choice: "On" });
      }),
    ),
  );
});

describe("reading the choices of a Realm's panels", () => {
  it.live("shows a Realm's own choice and what Inherit gives there: On", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        expect(yield* choiceAt({ _tag: "Realm", realmId: work })).toMatchObject({
          choice: "Off",
          inherited: "On",
          inheritedFrom: null,
        });
      }),
    ),
  );

  it.live("marks a Realm's Borderlands and an outpost as inheriting from the Realm", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const job = yield* outpostQuestIn(world.directory, "job", work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        const inherited = { choice: null, inherited: "Off", inheritedFrom: "Realm" };
        expect(yield* choiceAt({ _tag: "Borderlands", realmId: work })).toMatchObject(inherited);
        expect(yield* choiceAt({ _tag: "Outpost", outpostId: job.outpostId })).toMatchObject(inherited);
      }),
    ),
  );

  it.live("marks a quest as inheriting from its Realm when neither its outpost nor its Borderlands chose", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const job = yield* outpostQuestIn(world.directory, "job", work);
        const free = yield* borderlandsQuestIn(work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        const inherited = { choice: null, inherited: "Off", inheritedFrom: "Realm" };
        expect(yield* choiceAt({ _tag: "Quest", missionId: job.missionId })).toMatchObject(inherited);
        expect(yield* choiceAt({ _tag: "Quest", missionId: free.missionId })).toMatchObject(inherited);
      }),
    ),
  );

  it.live("marks a quest as inheriting from its outpost or its Realm's Borderlands before its Realm", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const job = yield* outpostQuestIn(world.directory, "job", work);
        const free = yield* borderlandsQuestIn(work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        yield* switchOf({ _tag: "Outpost", outpostId: job.outpostId }, "On");
        yield* switchOf({ _tag: "Borderlands", realmId: work }, "On");
        expect(yield* choiceAt({ _tag: "Quest", missionId: job.missionId })).toMatchObject({
          inherited: "On",
          inheritedFrom: "Outpost",
        });
        expect(yield* choiceAt({ _tag: "Quest", missionId: free.missionId })).toMatchObject({
          inherited: "On",
          inheritedFrom: "Borderlands",
        });
      }),
    ),
  );

  it.live("refuses to read the choices of a Realm that does not exist", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        const refused = yield* Effect.flip(
          call({ _tag: "ReadConnectorChoices", level: { _tag: "Realm", realmId: RealmId.make("nowhere") } }),
        );
        expect(refused).toMatchObject({ kind: "NotFound", message: "No such Realm." });
      }),
    ),
  );
});

describe("reading a thread's panel", () => {
  it.live("lists a connector's tools for a quest of a Realm that left it on and not for one that switched it off", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const work = yield* createWorkRealm;
        const home = yield* borderlandsQuestIn(defaultRealmId);
        const job = yield* borderlandsQuestIn(work);
        yield* switchOf({ _tag: "Realm", realmId: work }, "Off");
        const toolsOf = (threadId: ThreadId) =>
          call({ _tag: "ReadThreadPanel", threadId }).pipe(
            Effect.map((panel) => panel.connectorTools.map((tool) => tool.connectorId)),
          );
        expect(yield* toolsOf(home.threadId)).toContain("calendar");
        expect(yield* toolsOf(job.threadId)).toEqual([]);
      }),
    ),
  );
});
