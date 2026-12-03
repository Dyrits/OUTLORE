import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type RealmId, type WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { tiersInRealm } from "../../src/work/realmCompanions.ts";
import { guildmaster, say } from "../fixtures/guildmaster.ts";
import { call, codexBackup, settle, startMission, withService } from "../fixtures/service.ts";
import { setUp } from "../fixtures/workspaces.ts";

// The Realm's default Companion (realm-workspaces, Realms): it starts the new quests the owner did not give a Companion
// for, in the Outposts and the Borderlands of that Realm, and no other quest.

const realmCompanion = {
  accountId: null,
  backups: [codexBackup],
  effort: "High",
  harness: "codex",
  model: "gpt-5",
} as const;

const makeRealmWithCompanion = Effect.gen(function* () {
  const realm = yield* call({
    _tag: "CreateRealm",
    crest: { emblem: "shield", hue: 210 },
    look: "Dark",
    name: "Pro",
    theme: { _tag: "Classic", name: "TokyoNight" },
  });
  yield* call({ _tag: "UpdateRealm", defaultCompanion: realmCompanion, realmId: realm.id });
  return realm.id;
});

const makeOutpost = (name: string, realmId: RealmId) =>
  Effect.gen(function* () {
    yield* call({ _tag: "CreateOutpost", name, path: null, realmId });
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ id: WorkspaceId }>`SELECT id FROM workspaces WHERE name = ${name}`;
    if (row === undefined) return yield* Effect.die("The outpost was not made.");
    return row.id;
  });

const readTopThreadRunner = (threadId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ backups: string; effort: string; harness: string; model: string }>`
      SELECT harness, model, effort, backups FROM threads WHERE id = ${threadId}`;
    if (row === undefined) return yield* Effect.die("The thread was not made.");
    return { ...row, backups: JSON.parse(row.backups) };
  });

describe("starting a quest in a Realm with a default Companion", () => {
  it.live("starts an empty quest in an Outpost of the Realm on the Realm's Companion and backups", () =>
    withService(
      Effect.gen(function* () {
        const realmId = yield* makeRealmWithCompanion;
        const outpostId = yield* makeOutpost("work", realmId);
        const started = yield* call({ _tag: "StartEmptyQuest", outpostId, requestId: "one" });
        expect(yield* readTopThreadRunner(started.threadId)).toEqual({
          backups: [codexBackup],
          effort: "High",
          harness: "codex",
          model: "gpt-5",
        });
      }),
    ),
  );

  it.live("starts an empty Borderlands quest of the Realm on the Realm's Companion", () =>
    withService(
      Effect.gen(function* () {
        const realmId = yield* makeRealmWithCompanion;
        const started = yield* call({ _tag: "StartEmptyQuest", outpostId: null, realmId, requestId: "one" });
        expect(yield* readTopThreadRunner(started.threadId)).toMatchObject({ harness: "codex", model: "gpt-5" });
      }),
    ),
  );

  it.live("starts a quest on the Realm's Companion when the owner left the Companion unchosen", () =>
    withService(
      Effect.gen(function* () {
        const realmId = yield* makeRealmWithCompanion;
        const started = yield* startMission({ isCompanionChosen: false, realmId, text: "Hello" });
        expect(yield* readTopThreadRunner(started.threadId)).toMatchObject({ harness: "codex", model: "gpt-5" });
      }),
    ),
  );

  it.live("keeps the Companion the owner chose even when it equals the Workshop default", () =>
    withService(
      Effect.gen(function* () {
        const realmId = yield* makeRealmWithCompanion;
        const started = yield* startMission({ effort: "default", model: "default", realmId, text: "Hello" });
        expect(yield* readTopThreadRunner(started.threadId)).toMatchObject({
          backups: [],
          effort: "default",
          harness: "claude",
          model: "default",
        });
      }),
    ),
  );

  it.live("starts a quest in the default Realm on the Workshop's Companion", () =>
    withService(
      Effect.gen(function* () {
        yield* makeRealmWithCompanion;
        const started = yield* call({
          _tag: "StartEmptyQuest",
          outpostId: null,
          realmId: defaultRealmId,
          requestId: "one",
        });
        expect(yield* readTopThreadRunner(started.threadId)).toMatchObject({ backups: [], harness: "claude" });
      }),
    ),
  );

  it.live("leaves Chronicler's own Companion unchanged in an Outpost of the Realm", () =>
    withService(
      Effect.gen(function* () {
        const realmId = yield* makeRealmWithCompanion;
        const outpostId = yield* makeOutpost("work", realmId);
        const place = yield* call({ _tag: "ReadGuildmaster", channelId: outpostId });
        expect(yield* readTopThreadRunner(place.threadId)).toMatchObject({ backups: [], harness: "claude" });
      }),
    ),
  );
});

const workshopBalanced = {
  accountId: null,
  backups: [],
  effort: "medium",
  harness: "codex",
  model: "gpt-6.1-terra",
} as const;
const realmBalanced = {
  accountId: null,
  backups: [codexBackup],
  effort: "high",
  harness: "claude",
  model: "claude-opus-5-5",
} as const;

describe("working out the tiers of a Realm", () => {
  it("keeps the Workshop's tiers when the Realm has no presets", () => {
    const tiers = { Balanced: workshopBalanced, Heavy: null, Light: null };
    expect(tiersInRealm(tiers, null)).toEqual(tiers);
  });

  it("keeps the Workshop's tiers when no preset of the Realm is named for a tier", () => {
    const tiers = { Balanced: workshopBalanced, Heavy: null, Light: null };
    const presets = { custom: [{ name: "Review", stack: realmBalanced }], tierNames: {} };
    expect(tiersInRealm(tiers, presets)).toEqual(tiers);
  });

  it("replaces a tier with the Realm's preset of the tier's name, ignoring case", () => {
    const tiers = { Balanced: workshopBalanced, Heavy: null, Light: null };
    const presets = { custom: [{ name: "balanced", stack: realmBalanced }], tierNames: {} };
    expect(tiersInRealm(tiers, presets)).toEqual({ Balanced: realmBalanced, Heavy: null, Light: null });
  });

  it("replaces a tier with the Realm's preset of the name the Realm gave the tier", () => {
    const tiers = { Balanced: workshopBalanced, Heavy: null, Light: null };
    const presets = { custom: [{ name: "Everyday", stack: realmBalanced }], tierNames: { Balanced: "Everyday" } };
    expect(tiersInRealm(tiers, presets)).toEqual({ Balanced: realmBalanced, Heavy: null, Light: null });
  });

  it("offers a tier the Workshop left unset when the Realm has a preset for it", () => {
    const tiers = { Balanced: null, Heavy: null, Light: null };
    const presets = { custom: [{ name: "Heavy", stack: realmBalanced }], tierNames: {} };
    expect(tiersInRealm(tiers, presets)).toEqual({ Balanced: null, Heavy: realmBalanced, Light: null });
  });
});

describe("choosing a tier for Chronicler in a Realm", () => {
  const proposeBalanced = (outpost: string | null) =>
    Effect.gen(function* () {
      const place = yield* guildmaster;
      const args = {
        ...(outpost === null ? {} : { outpost }),
        text: "Ordinary job",
        tier: "Balanced",
        title: "Ordinary",
      };
      yield* say(place.threadId, `call suggest_mission ${JSON.stringify(args)}`);
      const waiting = yield* settle(
        place.missionId,
        (detail) => detail.suggestions.some((suggestion) => suggestion.outcome === null),
        place.threadId,
      );
      return waiting.suggestions.find((suggestion) => suggestion.outcome === null);
    });

  const setUpTiers = Effect.gen(function* () {
    const settings = yield* call({ _tag: "ReadSettings" });
    yield* call({
      _tag: "UpdateSettings",
      settings: { ...settings, tiers: { Balanced: workshopBalanced, Heavy: null, Light: null } },
    });
    const realm = yield* call({
      _tag: "CreateRealm",
      crest: { emblem: "shield", hue: 210 },
      look: "Dark",
      name: "Pro",
      theme: { _tag: "Classic", name: "TokyoNight" },
    });
    yield* call({
      _tag: "UpdateRealm",
      presets: { custom: [{ name: "Balanced", stack: realmBalanced }], tierNames: {} },
      realmId: realm.id,
    });
    return realm.id;
  });

  it.live("proposes a quest on the Realm's preset for the tier in an Outpost of the Realm", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const realmId = yield* setUpTiers;
      yield* call({ _tag: "CreateOutpost", name: "work", path: `${home}/app`, realmId });
      expect(yield* proposeBalanced("work")).toMatchObject({
        backups: [codexBackup],
        harness: "claude",
        model: "claude-opus-5-5",
      });
    }).pipe(Effect.provide(layer));
  });

  it.live("proposes a quest on the Workshop's tier in the default Realm", () =>
    withService(
      Effect.gen(function* () {
        yield* setUpTiers;
        expect(yield* proposeBalanced(null)).toMatchObject({ harness: "codex", model: "gpt-6.1-terra" });
      }),
    ),
  );
});
