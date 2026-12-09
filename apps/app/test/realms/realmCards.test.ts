import { defaultRealmId, RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { RealmProvider, useRealms } from "../../src/realms";
import {
  cardOfRealm,
  createMemoryCardStorage,
  defaultRealmCard,
  mergeRealmCards,
  type RealmCard,
  readCachedRealmCards,
  realmCardOf,
  saveHostRealmCards,
} from "../../src/realms/realmCards";
import { makeRealm } from "../fixtures/fakeRealmHost";

const sampleTier = {
  accountId: null,
  backups: [],
  effort: "default",
  harness: "claude" as const,
  model: "claude-sonnet-5-5",
};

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
