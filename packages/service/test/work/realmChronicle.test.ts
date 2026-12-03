import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { call, withService } from "../fixtures/service.ts";
import {
  makeWorkRealm,
  seedErrand,
  seedMessage,
  seedMove,
  seedOutpost,
  seedQuest,
  seedQuestion,
} from "./realmFeedSeeds.ts";

// Each Realm gets one of everything the Chronicle shows, named after the Realm, so a feed shows at a glance whose it is.
const seedRealmItems = Effect.fnUntraced(function* (realmId: RealmId, name: string) {
  yield* seedOutpost(`w-${name}`, name, realmId);
  yield* seedQuest(`m-${name}`, realmId, { outpostId: `w-${name}` });
  yield* seedQuest(`m-${name}-done`, realmId, { ending: "Fulfilled" });
  yield* seedMove(`mv-${name}`, `m-${name}`, `w-${name}`, 20);
  yield* seedMessage(`msg-${name}`, `m-${name}`, `t-m-${name}`, 30);
  yield* seedErrand(`e-waiting-${name}`, `m-${name}`, { state: "Attention" });
  yield* seedQuestion(`q-${name}`, `m-${name}`, `e-waiting-${name}`, 40);
  yield* seedErrand(`e-failed-${name}`, `m-${name}`, { state: "Failed" });
});

const itemIdsOf = (name: string) => [
  `outpost:w-${name}`,
  `quest:m-${name}`,
  `quest:m-${name}-done`,
  `end:m-${name}-done`,
  `move:mv-${name}`,
  `replies:t-m-${name}`,
  `waiting:e-waiting-${name}`,
  `failed:e-failed-${name}`,
];

const readIds = Effect.fnUntraced(function* (realmId?: RealmId) {
  const items = yield* call(realmId === undefined ? { _tag: "ReadChronicle" } : { _tag: "ReadChronicle", realmId });
  return items.map((item) => item.id).toSorted();
});

describe("reading a Realm's Chronicle", () => {
  it.effect("shows only the Realm's own items", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedRealmItems(defaultRealmId, "home");
        yield* seedRealmItems(work.id, "work");
        expect(yield* readIds(defaultRealmId)).toEqual(itemIdsOf("home").toSorted());
        expect(yield* readIds(work.id)).toEqual(itemIdsOf("work").toSorted());
      }),
    ),
  );

  it.effect.each([
    ["Outposts opened", "outpost:w-work"],
    ["quests opened", "quest:m-work"],
    ["quests finished", "end:m-work-done"],
    ["quest Moves", "move:mv-work"],
    ["replies", "replies:t-m-work"],
    ["Waiting threads", "waiting:e-waiting-work"],
    ["Failed threads", "failed:e-failed-work"],
  ] as const)("keeps the %s of another Realm out", ([, itemId]) =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedRealmItems(defaultRealmId, "home");
        yield* seedRealmItems(work.id, "work");
        expect(yield* readIds(defaultRealmId)).not.toContain(itemId);
        expect(yield* readIds(work.id)).toContain(itemId);
      }),
    ),
  );

  it.effect("shows every Realm's items when no Realm is asked for", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedRealmItems(defaultRealmId, "home");
        yield* seedRealmItems(work.id, "work");
        expect(yield* readIds()).toEqual([...itemIdsOf("home"), ...itemIdsOf("work")].toSorted());
      }),
    ),
  );

  it.effect("shows every Realm's items when the Realm asked for is null", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedRealmItems(defaultRealmId, "home");
        yield* seedRealmItems(work.id, "work");
        const items = yield* call({ _tag: "ReadChronicle", realmId: null });
        expect(items.map((item) => item.id).toSorted()).toEqual(
          [...itemIdsOf("home"), ...itemIdsOf("work")].toSorted(),
        );
      }),
    ),
  );

  it.effect("shows nothing for a Realm that holds nothing", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedRealmItems(defaultRealmId, "home");
        expect(yield* readIds(work.id)).toEqual([]);
      }),
    ),
  );
});
