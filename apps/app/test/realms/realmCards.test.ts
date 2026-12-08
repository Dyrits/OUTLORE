import { defaultRealmId, type Realm, RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { RealmProvider, useRealms } from "../../src/realms";
import { saveActiveRealmForHost } from "../../src/realms/activeRealms";
import {
  cardOfRealm,
  createMemoryCardStorage,
  defaultRealmCard,
  mergeRealmCards,
  type RealmCard,
  readCachedRealmCards,
  realmCardOf,
  realmCardsStorageKey,
  removeHostRealmCards,
  saveHostRealmCards,
} from "../../src/realms/realmCards";

const sampleTier = {
  accountId: null,
  backups: [],
  effort: "default",
  harness: "claude" as const,
  model: "claude-sonnet-5-5",
};

const makeRealm = (overrides: Partial<Realm> & { readonly id: RealmId; readonly name: string }): Realm => ({
  archivedAt: null,
  createdAt: 1_700_000_000_000,
  crest: { number: 6 },
  defaultCompanion: null,
  look: "System",
  position: 0,
  presets: null,
  theme: { _tag: "Classic", name: "Iskios" },
  ...overrides,
});

describe("projecting Realm records into Realm cards", () => {
  it("strips non-card fields such as defaultCompanion, presets, archivedAt, and createdAt", () => {
    const realm = makeRealm({
      archivedAt: 1_700_000_000_500,
      createdAt: 1_700_000_000_000,
      crest: { number: 210 },
      defaultCompanion: sampleTier,
      id: RealmId.make("forge"),
      look: "Dark",
      name: "Forge",
      position: 2,
      presets: { custom: [{ name: "Builder", stack: sampleTier }], tierNames: {} },
      theme: { _tag: "Classic", name: "TokyoNight" },
    });

    const card = cardOfRealm(realm, "host-a", "Studio Mac", true);

    expect(card).toEqual({
      crest: { number: 210 },
      hostId: "host-a",
      hostName: "Studio Mac",
      id: RealmId.make("forge"),
      isReachable: true,
      look: "Dark",
      name: "Forge",
      position: 2,
      theme: realm.theme,
    });
    expect(Object.keys(card).sort()).toEqual([
      "crest",
      "hostId",
      "hostName",
      "id",
      "isReachable",
      "look",
      "name",
      "position",
      "theme",
    ]);
  });
});

describe("caching Realm cards in device storage", () => {
  it("keeps the cards under the key of Crest numbers, and drops the cards of drawn Crests", () => {
    const formerCards = JSON.stringify([
      {
        ...cardOfRealm(makeRealm({ id: RealmId.make("old"), name: "Old" }), "host-a", "Studio Mac", true),
        crest: { emblem: "compass", hue: 38 },
      },
    ]);
    const storage = createMemoryCardStorage({ "outlore:realm-cards-1": formerCards });
    expect(realmCardsStorageKey).toBe("outlore:realm-cards-2");
    expect(readCachedRealmCards(storage)).toEqual([]);
    expect(storage.getItem("outlore:realm-cards-1")).toBeNull();
  });

  it("reads no card whose Crest is not a number", () => {
    const card = cardOfRealm(makeRealm({ id: RealmId.make("drawn"), name: "Drawn" }), "host-a", "Studio Mac", true);
    const storage = createMemoryCardStorage({
      [realmCardsStorageKey]: JSON.stringify([{ ...card, crest: { emblem: "compass", hue: 38 } }]),
    });
    expect(readCachedRealmCards(storage)).toEqual([]);
  });

  it("round-trips saved host cards and marks cached cards unreachable on read", () => {
    const storage = createMemoryCardStorage();
    const alpha = makeRealm({ id: RealmId.make("alpha"), name: "Alpha", position: 1 });
    const beta = makeRealm({ id: RealmId.make("beta"), name: "Beta", position: 0 });
    const gamma = makeRealm({ id: RealmId.make("gamma"), name: "Gamma", position: 0 });

    saveHostRealmCards("host-a", "Studio", [alpha, beta], storage);
    saveHostRealmCards("host-b", "Laptop", [gamma], storage);

    const loaded = readCachedRealmCards(storage);
    expect(loaded.map((card) => `${card.hostId}:${card.id}:${card.isReachable}`)).toEqual([
      "host-a:beta:false",
      "host-a:alpha:false",
      "host-b:gamma:false",
    ]);
  });

  it("replaces only the updated host's cards when saving again", () => {
    const storage = createMemoryCardStorage();
    const first = makeRealm({ id: RealmId.make("first"), name: "First", position: 0 });
    const other = makeRealm({ id: RealmId.make("other"), name: "Other", position: 0 });
    const replacement = makeRealm({ id: RealmId.make("second"), name: "Second", position: 0 });

    saveHostRealmCards("host-a", "Studio", [first], storage);
    saveHostRealmCards("host-b", "Laptop", [other], storage);
    saveHostRealmCards("host-a", "Studio", [replacement], storage);

    const loaded = readCachedRealmCards(storage);
    expect(loaded.map((card) => `${card.hostId}:${card.id}`)).toEqual(["host-b:other", "host-a:second"]);
  });

  it("recovers cleanly from corrupt JSON, non-arrays, and malformed entries", () => {
    const brokenJson = createMemoryCardStorage({ [realmCardsStorageKey]: "{not-json" });
    expect(readCachedRealmCards(brokenJson)).toEqual([]);

    const nonArray = createMemoryCardStorage({ [realmCardsStorageKey]: JSON.stringify({ hostId: "host-a" }) });
    expect(readCachedRealmCards(nonArray)).toEqual([]);

    const valid = cardOfRealm(makeRealm({ id: RealmId.make("good"), name: "Good" }), "host-a", "Studio", false);
    const mixed = createMemoryCardStorage({
      [realmCardsStorageKey]: JSON.stringify([valid, { id: 123, name: null }, "corrupt"]),
    });
    expect(readCachedRealmCards(mixed)).toEqual([valid]);
  });

  it("removes only the specified host's cached cards", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards("host-a", "Studio", [makeRealm({ id: RealmId.make("studio-realm"), name: "Studio" })], storage);
    saveHostRealmCards("host-b", "Laptop", [makeRealm({ id: RealmId.make("laptop-realm"), name: "Laptop" })], storage);

    const remaining = removeHostRealmCards("host-a", storage);
    expect(remaining.map((card) => card.hostId)).toEqual(["host-b"]);
    expect(readCachedRealmCards(storage).map((card) => card.id)).toEqual([RealmId.make("laptop-realm")]);
  });

  it("preserves in-memory cards and active Realm choices across hosts when storage refuses writes", () => {
    const noopStorage = { getItem: () => null, setItem: () => {} };
    const afterHostA = saveHostRealmCards(
      "host-a",
      "Studio",
      [makeRealm({ id: RealmId.make("studio-realm"), name: "Studio" })],
      noopStorage,
      [],
    );
    const afterHostB = saveHostRealmCards(
      "host-b",
      "Laptop",
      [makeRealm({ id: RealmId.make("laptop-realm"), name: "Laptop" })],
      noopStorage,
      afterHostA,
    );
    expect(afterHostB.map((card) => `${card.hostId}:${card.id}`)).toEqual([
      "host-a:studio-realm",
      "host-b:laptop-realm",
    ]);

    const selectionsAfterHostA = saveActiveRealmForHost("host-a", RealmId.make("studio-realm"), noopStorage, {});
    const selectionsAfterHostB = saveActiveRealmForHost(
      "host-b",
      RealmId.make("laptop-realm"),
      noopStorage,
      selectionsAfterHostA,
    );
    expect(selectionsAfterHostB).toEqual({
      "host-a": RealmId.make("studio-realm"),
      "host-b": RealmId.make("laptop-realm"),
    });
  });
});

describe("merging live host Realms with cached cards from other hosts", () => {
  it("orders live host Realms by position and shows other hosts normally until one fails", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards(
      "host-b",
      "Work Mac",
      [
        makeRealm({ id: RealmId.make("work-late"), name: "Late", position: 2 }),
        makeRealm({ id: RealmId.make("work-early"), name: "Early", position: 0 }),
      ],
      storage,
    );
    const cached = readCachedRealmCards(storage);

    const liveRealms = [
      makeRealm({ id: RealmId.make("home-second"), name: "Second", position: 1 }),
      makeRealm({ id: RealmId.make("home-first"), name: "First", position: 0 }),
    ];

    const merged = mergeRealmCards("host-a", "Home Mac", liveRealms, true, cached);
    expect(merged.map((card) => `${card.hostId}:${card.id}:${card.isReachable}`)).toEqual([
      "host-a:home-first:true",
      "host-a:home-second:true",
      "host-b:work-early:true",
      "host-b:work-late:true",
    ]);
  });

  it("marks the live host's cached cards unreachable when it cannot be reached", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards(
      "host-a",
      "Home Mac",
      [makeRealm({ id: RealmId.make("home-cached"), name: "Cached Home", position: 0 })],
      storage,
    );
    saveHostRealmCards(
      "host-b",
      "Work Mac",
      [makeRealm({ id: RealmId.make("work-cached"), name: "Cached Work", position: 0 })],
      storage,
    );

    const merged = mergeRealmCards("host-a", "Home Mac", null, false, readCachedRealmCards(storage));
    expect(merged.map((card) => `${card.hostId}:${card.id}:${card.isReachable}`)).toEqual([
      "host-a:home-cached:false",
      "host-b:work-cached:true",
    ]);
  });
});

function RealmProbe() {
  const { activeRealm, activeRealmId, isUnreachable, realms } = useRealms();
  return createElement(Text, null, `${activeRealmId}:${activeRealm.name}:${isUnreachable}:${realms.length}`);
}

describe("providing Realm context with useRealms and RealmProvider", () => {
  it("provides the default Iskios card when no RealmProvider wraps a component", () => {
    const markup = renderToStaticMarkup(createElement(RealmProbe));
    expect(markup).toContain(`${defaultRealmId}:Iskios:false:1`);
  });

  it("exposes cached Realms as unreachable when the active host client is unavailable", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards(
      "host-a",
      "Studio",
      [makeRealm({ id: RealmId.make("workshop"), name: "Workshop", position: 0 })],
      storage,
    );
    const markup = renderToStaticMarkup(
      createElement(
        RealmProvider,
        {
          client: null,
          hostId: "host-a",
          hostName: "Studio",
          isReachable: false,
          onChooseHost: () => {},
          storage,
        },
        createElement(RealmProbe),
      ),
    );
    expect(markup).toContain("workshop:Workshop:true:1");
  });
});

const lookupCard = (hostId: string, name: string): RealmCard => ({ ...defaultRealmCard, hostId, name });

describe("finding the card of one host's Realm", () => {
  const cards = [lookupCard("local", "Local Iskios"), lookupCard("remote", "Remote Iskios")];

  it("matches the host as well as the Realm, since every host has its own default Realm", () => {
    expect(realmCardOf(cards, "remote", "iskios")?.name).toBe("Remote Iskios");
    expect(realmCardOf(cards, "local", "iskios")?.name).toBe("Local Iskios");
  });

  it("finds no card for a Realm the host does not hold", () => {
    expect(realmCardOf(cards, "remote", "lab")).toBeNull();
  });
});
