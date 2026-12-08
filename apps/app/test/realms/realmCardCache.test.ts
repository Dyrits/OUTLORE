import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { saveActiveRealmForHost } from "../../src/realms/activeRealms";
import {
  cardOfRealm,
  createMemoryCardStorage,
  readCachedRealmCards,
  realmCardsStorageKey,
  removeHostRealmCards,
  saveHostRealmCards,
} from "../../src/realms/realmCards";
import { makeRealm } from "../fixtures/fakeRealmHost";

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
