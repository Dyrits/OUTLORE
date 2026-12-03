import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { makeRealm } from "../fixtures/realms.ts";
import { call, fixture, register } from "../fixtures/service.ts";

// The owner saves lore at the Realm scope from the Lore page (realm-workspaces, What belongs to a Realm), where a thread's save_intel needs a thread to save from.

const live = () => register(fixture());

const listOf = (realmId: typeof defaultRealmId) =>
  call({ _tag: "ListIntel", realmId, scope: null, state: null, threadId: null });

describe("saving lore at the Realm scope as the owner", () => {
  it.live("saves lore of the Realm asked for, kept from every other Realm", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      const id = yield* call({
        _tag: "SaveIntel",
        kind: "Fact",
        realmId: pro.id,
        requestId: crypto.randomUUID(),
        text: " Pro bills hourly. ",
      });
      const inPro = yield* listOf(pro.id);
      const saved = inPro.loreEntries.find((loreEntry) => loreEntry.id === id);
      expect(saved).toMatchObject({
        kind: "Fact",
        savedByTitle: null,
        scope: "Realm",
        scopeLabel: "Realm Pro",
        text: "Pro bills hourly.",
      });
      const inDefault = yield* listOf(defaultRealmId);
      expect(inDefault.loreEntries.map((loreEntry) => loreEntry.id)).not.toContain(id);
    }).pipe(Effect.provide(layer));
  });

  it.live("saves a repeated request once and answers it as the first time", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const request = {
        _tag: "SaveIntel",
        kind: "Fact",
        realmId: defaultRealmId,
        requestId: crypto.randomUUID(),
        text: "The forge closes at six.",
      } as const;
      const first = yield* call(request);
      expect(yield* call(request)).toBe(first);
      const listed = yield* listOf(defaultRealmId);
      expect(listed.loreEntries.filter((loreEntry) => loreEntry.text === request.text)).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses an empty text with its reason", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const failure = yield* call({
        _tag: "SaveIntel",
        kind: "Fact",
        realmId: defaultRealmId,
        requestId: crypto.randomUUID(),
        text: "   ",
      }).pipe(Effect.flip);
      expect(failure.message).toContain("empty");
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses a Realm that does not exist", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      const failure = yield* call({
        _tag: "SaveIntel",
        kind: "Fact",
        realmId: RealmId.make("no-such-realm"),
        requestId: crypto.randomUUID(),
        text: "Nothing to save here.",
      }).pipe(Effect.flip);
      expect(failure.message).toContain("no-such-realm");
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses an archived Realm", () => {
    const { layer } = live();
    return Effect.gen(function* () {
      yield* makeRealm("Other");
      const pro = yield* makeRealm("Pro");
      yield* call({ _tag: "CreateOutpost", name: "work", path: null, realmId: pro.id });
      yield* call({ _tag: "DeleteRealm", realmId: pro.id });
      const failure = yield* call({
        _tag: "SaveIntel",
        kind: "Fact",
        realmId: pro.id,
        requestId: crypto.randomUUID(),
        text: "Nothing to save here.",
      }).pipe(Effect.flip);
      expect(failure.message).toContain("archived");
    }).pipe(Effect.provide(layer));
  });
});
