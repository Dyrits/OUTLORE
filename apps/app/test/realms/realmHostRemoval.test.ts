import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { activeRealmsStorageKey, readActiveRealmsByHost } from "../../src/realms/activeRealms";
import {
  createMemoryCardStorage,
  pruneRealmCards,
  readCachedRealmCards,
  realmCardsStorageKey,
  saveHostRealmCards,
} from "../../src/realms/realmCards";
import { createRealmStore } from "../../src/realms/realmStore";
import type { RealmStoreConnection } from "../../src/realms/realmStoreTypes";
import { connectFakeHost, type FakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";

const studio = makeRealm({ id: "studio", name: "Studio" });
const lab = makeRealm({ id: "lab", name: "Lab" });

/** Storage holding both hosts' cards that refuses every later write. */
const frozenStorage = () => {
  const seeded = createMemoryCardStorage();
  saveHostRealmCards("host-b", "Laptop", [lab], seeded, saveHostRealmCards("host-a", "Studio Mac", [studio], seeded));
  return { getItem: seeded.getItem, setItem: () => {} };
};

const connectionTo = (host: FakeHost, hostId: string, known: ReadonlyArray<string>): RealmStoreConnection => ({
  client: host.client,
  hostId,
  hostName: "Studio Mac",
  isReachable: true,
  knownHostKeys: new Set(known),
  onChooseHost: () => {},
});

const unpaired: RealmStoreConnection = {
  client: null,
  hostId: null,
  hostName: "This browser",
  isReachable: true,
  knownHostKeys: new Set(),
  onChooseHost: () => {},
};

const hostsOf = (cards: ReadonlyArray<{ readonly hostId: string }>) => [...new Set(cards.map((card) => card.hostId))];

describe("pruning Realm cards while storage refuses writes", () => {
  it("does not restore a pruned host from storage on the next save", () => {
    const storage = frozenStorage();
    const pruned = pruneRealmCards(new Set(["host-a"]), storage, readCachedRealmCards(storage));

    const saved = saveHostRealmCards("host-a", "Studio Mac", [studio], storage, pruned);

    expect(hostsOf(saved)).toEqual(["host-a"]);
  });

  it("keeps an emptied cache empty on the next prune", () => {
    const storage = frozenStorage();
    const emptied = pruneRealmCards(new Set(), storage, readCachedRealmCards(storage));

    expect(pruneRealmCards(new Set(["host-a", "host-b"]), storage, emptied)).toEqual([]);
  });

  it("keeps a removed host out of the running store after another host refreshes", async () => {
    const host = await connectFakeHost("host-a", [studio]);
    const store = createRealmStore(connectionTo(host, "host-a", ["host-a", "host-b"]), frozenStorage());
    store.start();
    await flush();

    store.setConnection(connectionTo(host, "host-a", ["host-a"]));
    host.pushChange();
    await flush();

    expect(hostsOf(store.getSnapshot().realms)).toEqual(["host-a"]);
    store.dispose();
    host.client.close();
  });
});

describe("forgetting a removed host", () => {
  it("drops the last browser host's cards and remembered Realm", async () => {
    const host = await connectFakeHost("host-a", [studio]);
    const storage = createMemoryCardStorage({
      [activeRealmsStorageKey]: JSON.stringify({ "host-a": RealmId.make("studio") }),
    });
    const store = createRealmStore(connectionTo(host, "host-a", ["host-a"]), storage);
    store.start();
    await flush();

    store.setConnection(unpaired);

    expect(hostsOf(store.getSnapshot().realms)).toEqual([]);
    expect(readCachedRealmCards(storage)).toEqual([]);
    expect(readActiveRealmsByHost(storage)).toEqual({});
    store.dispose();
    host.client.close();
  });

  it("does not rebuild a removed host's cards from an update still in flight", async () => {
    const host = await connectFakeHost("host-a", [studio], { shouldDeferUpdate: true });
    const storage = createMemoryCardStorage();
    const store = createRealmStore(connectionTo(host, "host-a", ["host-a", "host-b"]), storage);
    store.start();
    await flush();
    store.getSnapshot().updateActiveLook("Dark");
    await flush();
    const awaitingHostB = { ...connectionTo(host, "host-b", ["host-a", "host-b"]), client: null };
    store.setConnection(awaitingHostB);

    store.setConnection({ ...awaitingHostB, knownHostKeys: new Set(["host-b"]) });
    host.deferredUpdates[0]?.resolve();
    await flush();

    expect(storage.getItem(realmCardsStorageKey)).toBe("[]");
    expect(hostsOf(store.getSnapshot().realms)).toEqual([]);
    store.dispose();
    host.client.close();
  });
});
