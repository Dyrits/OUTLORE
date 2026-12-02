import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type LoreEntryId, type MissionId, type RealmId, type ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { loreInstructions, searchLoreText } from "../../src/lore/index.ts";
import { scopeHelp, searchInvalid } from "../../src/work/threadTools.ts";
import { advance, approveAll, historyOf, idle, idOf, loreEntryOf, panel, save, settleTurns } from "../fixtures/lore.ts";
import { call, entryOf, fixture, open, register, tool } from "../fixtures/service.ts";

// Stored and wire names keep `intel` so existing data and agents still work: request tags (`"ListIntel"`, ...), thread tool names (`save_intel`, ...) and table names (`intels`, ...).

// The Realm lore scope (realm-workspaces, Realm scopes; scoped-intel): read order Thread, Quest, Outpost, Realm, Global.

const live = () => register(fixture());

/** A new folder inside the fixture's directory, to work in as an Outpost. */
const folder = (directory: string, name: string) => {
  const path = join(directory, name);
  mkdirSync(path);
  return path;
};

/** A second Realm on the host. */
const createWorkRealm = call({
  _tag: "CreateRealm",
  crest: { emblem: "shield", hue: 210 },
  look: "Dark",
  name: "Work",
  theme: { _tag: "Classic", name: "TokyoNight" },
});

/** Puts a quest and the Outpost it works in under another Realm, as the owner's move will. */
const moveToRealm = (missionId: MissionId, realmId: RealmId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`UPDATE workspaces SET realm_id = ${realmId}
      WHERE id IN (SELECT workspace_id FROM threads WHERE mission_id = ${missionId})`;
    yield* sql`UPDATE missions SET realm_id = ${realmId} WHERE id = ${missionId}`;
  });

/** What `search_intel` answers for a query, optionally narrowed to a tool scope. */
const search = (threadId: ThreadId, query: string, scope: string | null = null) =>
  tool(threadId, "search_intel", scope === null ? { query } : { query, scope });

/** An errand opened beneath a thread that has finished its first turn. */
const errandOf = (parentId: ThreadId) =>
  Effect.gen(function* () {
    const opened = yield* open(parentId);
    yield* settleTurns;
    return opened.threadId;
  });

/** The lore entry's history entry of one kind, undone by the owner. */
const undoLast = (loreEntryId: LoreEntryId, kind: "Widened" | "Deleted") =>
  Effect.gen(function* () {
    const entry = entryOf((yield* historyOf(loreEntryId)).entries, kind);
    yield* call({ _tag: "UndoIntelChange", entryId: entry.id });
  });

describe("saving Realm lore", () => {
  it.effect("stores a save at the realm scope in the thread's Realm", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle();
      const answer = yield* save(threadId, "Release notes use plain words.", "realm");
      expect(answer).toContain("Saved lore entry");
      const [loreEntry] = (yield* panel()).loreEntries;
      expect(loreEntry).toMatchObject({ realmId: defaultRealmId, scope: "Realm", scopeLabel: "Realm Iskios" });
    }).pipe(Effect.provide(layer));
  });

  it.effect("finds Realm lore when search names the realm scope", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle();
      yield* save(threadId, "Release notes use plain words.", "realm");
      expect(yield* search(threadId, "plain", "realm")).toContain("Release notes use plain words.");
    }).pipe(Effect.provide(layer));
  });

  it.effect("leaves Realm lore out of a search narrowed to the quest", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle();
      yield* save(threadId, "Release notes use plain words.", "realm");
      expect(yield* search(threadId, "plain", "mission")).toContain("No lore");
    }).pipe(Effect.provide(layer));
  });

  it.effect("refuses to narrow Realm lore, naming it as realm lore", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle();
      const id = idOf(yield* save(threadId, "Release notes use plain words.", "realm"));
      const refusal = yield* tool(threadId, "update_intel", { id, scope: "mission" });
      expect(refusal).toContain("is realm lore");
      expect(refusal).toContain("only widens a scope");
    }).pipe(Effect.provide(layer));
  });

  it.effect("applies a thread's correction to Realm lore at once", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle();
      const id = idOf(yield* save(threadId, "Release notes use plain words.", "realm"));
      yield* tool(threadId, "update_intel", { id, text: "Release notes use short words." });
      expect((yield* loreEntryOf(id))?.text).toBe("Release notes use short words.");
      expect((yield* panel()).awaiting).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it("names the realm scope in the tool descriptions and the lore instructions", () => {
    expect(scopeHelp).toContain("realm:");
    expect(searchInvalid.text).toContain("realm");
    expect(loreInstructions).toContain("realm (");
  });
});

describe("reading Realm lore", () => {
  it.effect("keeps a Realm's lore out of the quests of another Realm", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const first = yield* idle();
      const second = yield* idle();
      const work = yield* createWorkRealm;
      yield* moveToRealm(second.missionId, work.id);
      yield* save(first.threadId, "Release notes use plain words.", "realm");
      expect(yield* search(second.threadId, "plain")).toContain("No lore");
      expect((yield* panel({ threadId: second.threadId })).loreEntries).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("shares a Realm's lore between its quests in different Outposts", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const first = yield* idle("Hello", folder(directory, "alpha"));
      const second = yield* idle("Hello", folder(directory, "beta"));
      yield* save(first.threadId, "Release notes use plain words.", "realm");
      expect(yield* search(second.threadId, "plain")).toContain("Release notes use plain words.");
    }).pipe(Effect.provide(layer));
  });

  it.effect("lists lore from the thread to global in the agreed read order", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const quest = yield* idle("Hello", folder(directory, "alpha"));
      const errandId = yield* errandOf(quest.threadId);
      yield* save(quest.threadId, "Cobalt global convention.", "global");
      yield* approveAll();
      yield* save(quest.threadId, "Amber realm convention.", "realm");
      yield* save(quest.threadId, "Birch outpost convention.", "workspace");
      yield* save(quest.threadId, "Cedar quest convention.", "mission");
      yield* save(errandId, "Dune errand convention.", "thread");
      const view = yield* panel({ threadId: errandId });
      expect(view.loreEntries.map((loreEntry) => loreEntry.scope)).toEqual([
        "Thread",
        "Thread",
        "Workspace",
        "Realm",
        "Global",
      ]);
      expect(view.loreEntries.map((loreEntry) => loreEntry.text)).toEqual([
        "Dune errand convention.",
        "Cedar quest convention.",
        "Birch outpost convention.",
        "Amber realm convention.",
        "Cobalt global convention.",
      ]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("ranks Chronicler's search by the same read order", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const quest = yield* idle("Hello", folder(directory, "alpha"));
      const errandId = yield* errandOf(quest.threadId);
      yield* save(quest.threadId, "Kestrel global convention.", "global");
      yield* approveAll();
      yield* advance(1000);
      yield* save(quest.threadId, "Kestrel realm convention.", "realm");
      yield* advance(1000);
      yield* save(quest.threadId, "Kestrel outpost convention.", "workspace");
      yield* advance(1000);
      yield* save(quest.threadId, "Kestrel quest convention.", "mission");
      yield* advance(1000);
      yield* save(errandId, "Kestrel errand convention.", "thread");
      const answer = yield* searchLoreText(quest.threadId, "kestrel", [], null, true);
      const positions = ["errand", "quest", "outpost", "realm", "global"].map((word) =>
        answer.indexOf(`Kestrel ${word} convention.`),
      );
      expect(positions.every((position) => position >= 0)).toBe(true);
      expect(positions).toEqual(positions.toSorted((first, second) => first - second));
    }).pipe(Effect.provide(layer));
  });

  it.effect("lists a deleted Realm lore entry among the deleted lore of the Realm's quests", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const first = yield* idle();
      const second = yield* idle();
      const id = idOf(yield* save(first.threadId, "Release notes use plain words.", "realm"));
      yield* tool(first.threadId, "forget_intel", { id });
      const view = yield* panel({ state: "Deleted", threadId: second.threadId });
      expect(view.deleted.map((loreEntry) => loreEntry.text)).toEqual(["Release notes use plain words."]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("keeps a deleted Realm lore entry out of the deleted lore of another Realm's quests", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const first = yield* idle();
      const second = yield* idle();
      const work = yield* createWorkRealm;
      yield* moveToRealm(second.missionId, work.id);
      const id = idOf(yield* save(first.threadId, "Release notes use plain words.", "realm"));
      yield* tool(first.threadId, "forget_intel", { id });
      const view = yield* panel({ state: "Deleted", threadId: second.threadId });
      expect(view.deleted).toEqual([]);
    }).pipe(Effect.provide(layer));
  });
});

describe("widening lore to a Realm", () => {
  it.effect("waits for the owner, then stores the lore at the Realm", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle("Hello", folder(directory, "alpha"));
      const id = idOf(yield* save(threadId, "Release notes use plain words.", "workspace"));
      yield* tool(threadId, "update_intel", { id, scope: "realm" });
      const awaiting = (yield* panel()).awaiting;
      expect(awaiting.map((change) => change.scopeLabel)).toEqual(["Realm Iskios"]);
      expect(yield* loreEntryOf(id)).toMatchObject({ realmId: null, scope: "Workspace" });
      yield* approveAll();
      expect(yield* loreEntryOf(id)).toMatchObject({ realmId: defaultRealmId, scope: "Realm" });
    }).pipe(Effect.provide(layer));
  });

  it.effect("makes the lore readable by a quest of the Realm that has no Outpost", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const first = yield* idle("Hello", folder(directory, "alpha"));
      const second = yield* idle();
      const id = idOf(yield* save(first.threadId, "Release notes use plain words.", "workspace"));
      yield* tool(first.threadId, "update_intel", { id, scope: "realm" });
      yield* approveAll();
      expect(yield* search(second.threadId, "plain")).toContain("Release notes use plain words.");
    }).pipe(Effect.provide(layer));
  });

  it.effect("keeps the widened lore out of the quests of another Realm", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const first = yield* idle("Hello", folder(directory, "alpha"));
      const second = yield* idle();
      const work = yield* createWorkRealm;
      yield* moveToRealm(second.missionId, work.id);
      const id = idOf(yield* save(first.threadId, "Release notes use plain words.", "workspace"));
      yield* tool(first.threadId, "update_intel", { id, scope: "realm" });
      yield* approveAll();
      expect(yield* search(second.threadId, "plain")).toContain("No lore");
    }).pipe(Effect.provide(layer));
  });

  it.effect("puts the Outpost back when the owner undoes the widening", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle("Hello", folder(directory, "alpha"));
      const id = idOf(yield* save(threadId, "Release notes use plain words.", "workspace"));
      yield* tool(threadId, "update_intel", { id, scope: "realm" });
      yield* approveAll();
      yield* undoLast(id, "Widened");
      expect(yield* loreEntryOf(id)).toMatchObject({ realmId: null, scope: "Workspace" });
    }).pipe(Effect.provide(layer));
  });

  it.effect("declines to approve a widening once the lore entry changed", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle("Hello", folder(directory, "alpha"));
      const id = idOf(yield* save(threadId, "Release notes use plain words.", "workspace"));
      yield* tool(threadId, "update_intel", { id, scope: "realm" });
      yield* call({ _tag: "EditIntel", loreEntryId: id, text: "Release notes use short words." });
      const [change] = (yield* panel()).awaiting;
      if (change === undefined) return yield* Effect.die("The widening is not awaiting approval.");
      const refusal = yield* call({ _tag: "ResolveIntelChange", changeId: change.id, isApproved: true }).pipe(
        Effect.flip,
      );
      expect(refusal.message).toContain("changed since the proposal");
    }).pipe(Effect.provide(layer));
  });
});

describe("reading a lore snapshot saved before Realms", () => {
  /** Strips the Realm from every stored snapshot, as lore saved before migration 0085 has none. */
  const stripRealmsFromSnapshots = Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`UPDATE intel_history SET before_state = json_remove(before_state, '$.realmId'),
      after_state = json_remove(after_state, '$.realmId')`;
  });

  it.effect("undoes a deletion from a snapshot that names no Realm", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle("Hello", folder(directory, "alpha"));
      const id = idOf(yield* save(threadId, "The outpost uses tabs.", "workspace"));
      yield* tool(threadId, "forget_intel", { id });
      yield* stripRealmsFromSnapshots;
      yield* undoLast(id, "Deleted");
      expect(yield* loreEntryOf(id)).toMatchObject({
        realmId: null,
        scope: "Workspace",
        text: "The outpost uses tabs.",
      });
    }).pipe(Effect.provide(layer));
  });

  it.effect("reads the history of a lore entry whose snapshots name no Realm", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { threadId } = yield* idle("Hello", folder(directory, "alpha"));
      const id = idOf(yield* save(threadId, "The outpost uses tabs.", "workspace"));
      yield* stripRealmsFromSnapshots;
      const history = yield* historyOf(id);
      expect(history.entries.map((entry) => entry.scopeLabel)).toEqual(["Outpost alpha"]);
    }).pipe(Effect.provide(layer));
  });
});

describe("proposing widening from evidence in Realms", () => {
  /** The same convention saved in the Outposts alpha and beta, and a third quest's gamma. */
  const threeOutposts = (directory: string) =>
    Effect.gen(function* () {
      const alpha = yield* idle("Hello", folder(directory, "alpha"));
      const beta = yield* idle("Hello", folder(directory, "beta"));
      const gamma = yield* idle("Hello", folder(directory, "gamma"));
      yield* save(alpha.threadId, "Commit messages use the imperative mood.", "workspace");
      yield* save(beta.threadId, "Commit messages use the imperative mood, always.", "workspace");
      yield* save(gamma.threadId, "Commit messages use the imperative mood, please.", "workspace");
      return { alpha, beta, gamma };
    });

  it.effect("proposes nothing for the same lore in Outposts of two Realms", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const alpha = yield* idle("Hello", folder(directory, "alpha"));
      const beta = yield* idle("Hello", folder(directory, "beta"));
      const work = yield* createWorkRealm;
      yield* moveToRealm(beta.missionId, work.id);
      yield* save(alpha.threadId, "Commit messages use the imperative mood.", "workspace");
      yield* save(beta.threadId, "Commit messages use the imperative mood, always.", "workspace");
      expect((yield* panel()).proposals).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("proposes a widening of only the Outposts of one Realm", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { gamma } = yield* threeOutposts(directory);
      const work = yield* createWorkRealm;
      yield* moveToRealm(gamma.missionId, work.id);
      const [proposal, ...rest] = (yield* panel()).proposals;
      expect(rest).toEqual([]);
      expect(proposal?.loreEntries.map((loreEntry) => loreEntry.scopeLabel).toSorted()).toEqual([
        "Outpost alpha",
        "Outpost beta",
      ]);
    }).pipe(Effect.provide(layer));
  });
});

describe("listing a Realm's lore", () => {
  /** Lore of two Realms: Realm lore, Outpost lore and a global entry. */
  const loreOfTwoRealms = (directory: string) =>
    Effect.gen(function* () {
      const home = yield* idle("Hello", folder(directory, "home"));
      const away = yield* idle("Hello", folder(directory, "away"));
      const work = yield* createWorkRealm;
      yield* moveToRealm(away.missionId, work.id);
      yield* save(home.threadId, "Amber home realm convention.", "realm");
      yield* save(home.threadId, "Birch home outpost convention.", "workspace");
      yield* save(home.threadId, "Cedar home quest convention.", "mission");
      yield* save(away.threadId, "Dune work realm convention.", "realm");
      yield* save(away.threadId, "Ember work outpost convention.", "workspace");
      yield* save(home.threadId, "Flint global convention.", "global");
      yield* approveAll();
      return { away, home, work };
    });
  const textsOf = (realmId: RealmId | null, state: "Deleted" | null = null) =>
    call({
      _tag: "ListIntel",
      realmId,
      scope: null,
      state,
      threadId: null,
      workspaceId: null,
    }).pipe(
      Effect.map((view) => ({
        deleted: view.deleted.map((loreEntry) => loreEntry.text).toSorted(),
        loreEntries: view.loreEntries.map((loreEntry) => loreEntry.text).toSorted(),
      })),
    );

  it.effect("lists the Realm's own lore at every scope and the global lore", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { work } = yield* loreOfTwoRealms(directory);
      expect((yield* textsOf(work.id)).loreEntries).toEqual([
        "Dune work realm convention.",
        "Ember work outpost convention.",
        "Flint global convention.",
      ]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("lists every Realm's lore when no Realm is named", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      yield* loreOfTwoRealms(directory);
      expect((yield* textsOf(null)).loreEntries).toHaveLength(6);
    }).pipe(Effect.provide(layer));
  });

  it.effect("lists only the named Realm's deleted lore", () => {
    const { directory, layer } = live();
    return Effect.gen(function* () {
      const { away, home, work } = yield* loreOfTwoRealms(directory);
      const sql = yield* SqlClient.SqlClient;
      const [homeRealm] = yield* sql<{ id: string }>`SELECT id FROM intels WHERE text = 'Amber home realm convention.'`;
      const [workRealm] = yield* sql<{ id: string }>`SELECT id FROM intels WHERE text = 'Dune work realm convention.'`;
      yield* tool(home.threadId, "forget_intel", { id: homeRealm?.id ?? "" });
      yield* tool(away.threadId, "forget_intel", { id: workRealm?.id ?? "" });
      expect((yield* textsOf(work.id, "Deleted")).deleted).toEqual(["Dune work realm convention."]);
    }).pipe(Effect.provide(layer));
  });
});
