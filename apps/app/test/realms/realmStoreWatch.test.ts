import { RealmId, type RealmWatchCard } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { createMemoryCardStorage, readCachedRealmCards } from "../../src/realms/realmCards";
import { createRealmStore } from "../../src/realms/realmStore";
import type { RealmStoreConnection } from "../../src/realms/realmStoreTypes";
import { connectFakeHost, type FakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";

// What the Realm store does with what the watch links learn of other hosts (realm-workspaces task 55): their cards are
// saved as today, their counts kept in memory only, and an unreachable host's Crests dimmed with the reason.

const watchedCard = (id: string, needsOwner: number, position = 0): RealmWatchCard => ({
  crest: { emblem: "tower", hue: 120 },
  id: RealmId.make(id),
  look: "Light",
  name: `Realm ${id}`,
  needsOwner,
  position,
  theme: { _tag: "Classic", name: "Flexoki" },
});

const connectionTo = (host: FakeHost): RealmStoreConnection => ({
  client: host.client,
  hostId: "studio",
  hostName: "Studio",
  isReachable: true,
  knownHostKeys: new Set(["studio", "laptop", "local"]),
  onChooseHost: () => {},
});

const started = async () => {
  const host = await connectFakeHost("studio", [makeRealm({ id: "iskios", name: "Iskios" })]);
  const storage = createMemoryCardStorage();
  const store = createRealmStore(connectionTo(host), storage);
  store.start();
  await flush();
  return { host, storage, store };
};

describe("showing what the watch links learn", () => {
  it("saves a watched host's cards as today and keeps its counts in memory only", async () => {
    const { storage, store } = await started();
    store.applyWatch({
      hostKey: "laptop",
      hostName: "Laptop",
      isReachable: true,
      realms: [watchedCard("garden", 0, 1), watchedCard("iskios", 3, 0)],
    });
    const laptopCards = store.getSnapshot().realms.filter((card) => card.hostId === "laptop");
    expect(laptopCards.map((card) => [card.id, card.name, card.isReachable])).toEqual([
      ["iskios", "Realm iskios", true],
      ["garden", "Realm garden", true],
    ]);
    expect(store.getSnapshot().needsOwner.get("laptop/iskios")).toBe(3);
    expect(store.getSnapshot().needsOwner.get("laptop/garden")).toBe(0);
    const saved = readCachedRealmCards(storage).filter((card) => card.hostId === "laptop");
    expect(saved.map((card) => card.id)).toEqual(["iskios", "garden"]);
    expect(JSON.stringify(saved)).not.toContain("needsOwner");
  });

  it("replaces a host's counts with each report, dropping a Realm it no longer lists", async () => {
    const { store } = await started();
    store.applyWatch({ hostKey: "laptop", hostName: "Laptop", isReachable: true, realms: [watchedCard("a", 1)] });
    store.applyWatch({ hostKey: "laptop", hostName: "Laptop", isReachable: true, realms: [watchedCard("b", 2)] });
    expect([...store.getSnapshot().needsOwner]).toEqual([["laptop/b", 2]]);
    expect(store.getSnapshot().realms.some((card) => card.hostId === "laptop" && card.id === "a")).toBe(false);
  });

  it("dims an unreachable host's Crests with the reason, and brings them back when it answers", async () => {
    const { store } = await started();
    store.applyWatch({ hostKey: "laptop", hostName: "Laptop", isReachable: true, realms: [watchedCard("a", 1)] });
    store.applyWatch({ failure: "The host is not connected right now.", hostKey: "laptop", isReachable: false });
    const dimmed = store.getSnapshot();
    expect(dimmed.realms.find((card) => card.hostId === "laptop")?.isReachable).toBe(false);
    expect(dimmed.hostFailures.get("laptop")).toBe("The host is not connected right now.");
    // What an unreachable host needed is not shown as if it were known now.
    expect(dimmed.needsOwner.has("laptop/a")).toBe(false);
    store.applyWatch({ hostKey: "laptop", hostName: "Laptop", isReachable: true, realms: [watchedCard("a", 0)] });
    expect(store.getSnapshot().realms.find((card) => card.hostId === "laptop")?.isReachable).toBe(true);
    expect(store.getSnapshot().hostFailures.has("laptop")).toBe(false);
  });

  it("leaves the selected host's cards to its own link", async () => {
    const { store } = await started();
    store.applyWatch({ hostKey: "studio", hostName: "Studio", isReachable: true, realms: [watchedCard("other", 4)] });
    store.applyWatch({ failure: "Gone", hostKey: "studio", isReachable: false });
    const snapshot = store.getSnapshot();
    expect(snapshot.realms.filter((card) => card.hostId === "studio").map((card) => card.id)).toEqual(["iskios"]);
    expect(snapshot.isUnreachable).toBe(false);
    expect(snapshot.needsOwner.size).toBe(0);
  });

  it("drops what a watch link said of a host once that host is selected", async () => {
    const { host, store } = await started();
    store.applyWatch({ hostKey: "laptop", hostName: "Laptop", isReachable: true, realms: [watchedCard("a", 2)] });
    store.applyWatch({ failure: "Gone", hostKey: "local", isReachable: false });
    store.setConnection({ ...connectionTo(host), client: null, hostId: "laptop" });
    store.setConnection(connectionTo(host));
    // Back on the first host, the count from before the visit is not shown as if it were known now.
    expect(store.getSnapshot().needsOwner.has("laptop/a")).toBe(false);
    expect(store.getSnapshot().hostFailures.get("local")).toBe("Gone");
  });

  it("ignores a report about a host no longer paired", async () => {
    const { store } = await started();
    store.applyWatch({ hostKey: "gone", hostName: "Gone", isReachable: true, realms: [watchedCard("a", 1)] });
    expect(store.getSnapshot().realms.some((card) => card.hostId === "gone")).toBe(false);
    expect(store.getSnapshot().needsOwner.size).toBe(0);
  });
});
