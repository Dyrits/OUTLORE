import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { approvedCall } from "../fixtures/guildmaster.ts";
import { listBoard, makeRealm } from "../fixtures/realms.ts";
import { call } from "../fixtures/service.ts";
import { setUp } from "../fixtures/workspaces.ts";

// A Realm lists the Rituals of all its Outposts (realm-workspaces, What belongs to a Realm).

describe("listing the Rituals of one Realm", () => {
  it.live("lists only the Rituals of the Outposts of the Realm asked for", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      yield* call({ _tag: "CreateOutpost", name: "work", path: join(home, "app"), realmId: pro.id });
      yield* call({ _tag: "CreateOutpost", name: "home", path: join(home, "app", "lib"), realmId: defaultRealmId });
      const outposts = (yield* listBoard()).workspaces;
      for (const [outpost, title] of [
        ["work", "Digest"],
        ["home", "Chores"],
      ] as const) {
        const channelId = outposts.find(({ name }) => name === outpost)?.id;
        if (channelId === undefined) return yield* Effect.die("Missing outpost");
        const channel = yield* call({ _tag: "ReadGuildmaster", channelId });
        yield* approvedCall(channel, "create_ritual", {
          instruction: "Say hello",
          schedule: { _tag: "Hourly", hours: 1 },
          title,
        });
      }
      const inPro = yield* call({ _tag: "ListRituals", realmId: pro.id });
      const inDefault = yield* call({ _tag: "ListRituals", realmId: defaultRealmId });
      const everywhere = yield* call({ _tag: "ListRituals" });
      expect(inPro.map((ritual) => ritual.title)).toEqual(["Digest"]);
      expect(inDefault.map((ritual) => ritual.title)).toEqual(["Chores"]);
      expect(everywhere.map((ritual) => ritual.title).toSorted()).toEqual(["Chores", "Digest"]);
    }).pipe(Effect.provide(layer));
  });

  it.live("lists nothing for a Realm whose Outposts hold no Ritual", () => {
    const { layer } = setUp();
    return Effect.gen(function* () {
      const empty = yield* makeRealm("Empty");
      expect(yield* call({ _tag: "ListRituals", realmId: empty.id })).toEqual([]);
    }).pipe(Effect.provide(layer));
  });
});

describe("making a Ritual in the Realm in view", () => {
  const request = (realmId?: RealmId) =>
    ({
      _tag: "CreateRitual",
      fallbacks: [],
      instruction: "Say hello",
      primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
      requestId: crypto.randomUUID(),
      schedule: { _tag: "Hourly", hours: 1 },
      title: "Digest",
      workspacePath: null,
      ...(realmId === undefined ? {} : { realmId }),
    }) as const;

  it.live("puts a Ritual with no origin quest and no Outpost in the Borderlands of the Realm named", () => {
    const { layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      yield* call(request(pro.id));
      expect((yield* call({ _tag: "ListRituals", realmId: pro.id })).map((ritual) => ritual.title)).toEqual(["Digest"]);
      expect(yield* call({ _tag: "ListRituals", realmId: defaultRealmId })).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.live("puts a Ritual whose folder is already an Outpost in that Outpost's Realm, whatever Realm is named", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      yield* call({ _tag: "CreateOutpost", name: "work", path: join(home, "app"), realmId: pro.id });
      yield* call({ ...request(defaultRealmId), workspacePath: join(home, "app") });
      expect((yield* call({ _tag: "ListRituals", realmId: pro.id })).map((ritual) => ritual.title)).toEqual(["Digest"]);
      expect(yield* call({ _tag: "ListRituals", realmId: defaultRealmId })).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.live("puts a Ritual whose folder becomes a new Outpost in the Realm named", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      yield* call({ ...request(pro.id), workspacePath: join(home, "app") });
      expect((yield* call({ _tag: "ListRituals", realmId: pro.id })).map((ritual) => ritual.title)).toEqual(["Digest"]);
    }).pipe(Effect.provide(layer));
  });

  it.live("keeps the default Realm for a request from an older client that names none", () => {
    const { layer } = setUp();
    return Effect.gen(function* () {
      yield* makeRealm("Pro");
      yield* call(request());
      expect((yield* call({ _tag: "ListRituals", realmId: defaultRealmId })).map((ritual) => ritual.title)).toEqual([
        "Digest",
      ]);
    }).pipe(Effect.provide(layer));
  });
});
