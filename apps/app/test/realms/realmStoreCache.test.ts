import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  createMemoryCardStorage,
  localHostKey,
  readCachedRealmCards,
  saveHostRealmCards,
} from "../../src/realms/realmCards";
import { createRealmStore } from "../../src/realms/realmStore";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";

describe("pruning cached Realm cards when paired hosts change", () => {
  it("keeps cached cards while the host list is loading and prunes unpaired hosts once loaded", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards("host-a", "Studio", [makeRealm({ id: "iskios", name: "Iskios" })], storage);
    saveHostRealmCards("host-gone", "Old Laptop", [makeRealm({ id: "old", name: "Old" })], storage);

    const store = createRealmStore(
      {
        client: null,
        hostId: null,
        hostName: "This computer",
        isReachable: true,
        knownHostKeys: null,
        onChooseHost: () => {},
      },
      storage,
    );
    store.start();

    // Still loading (knownHostKeys is null): nothing pruned yet.
    expect(readCachedRealmCards(storage).map((card) => card.hostId)).toEqual(["host-a", "host-gone"]);

    // Once loaded with local + host-a, host-gone is pruned from storage and memory.
    store.setConnection({
      client: null,
      hostId: null,
      hostName: "This computer",
      isReachable: true,
      knownHostKeys: new Set([localHostKey, "host-a"]),
      onChooseHost: () => {},
    });
    expect(readCachedRealmCards(storage).map((card) => card.hostId)).toEqual(["host-a"]);
    expect(store.getSnapshot().realms.map((card) => card.hostId)).toEqual(["host-a"]);

    store.dispose();
  });
});

describe("preserving in-memory Realm state when storage refuses writes", () => {
  it("keeps both hosts' cards and active Realm selections in memory with a no-op storage", async () => {
    const noopStorage = { getItem: () => null, setItem: () => {} };
    const hostA = await connectFakeHost("host-a", [
      makeRealm({ id: "iskios", name: "Iskios", position: 0 }),
      makeRealm({ id: "work", name: "Work", position: 1 }),
    ]);
    const hostB = await connectFakeHost("host-b", [
      makeRealm({ id: "iskios", name: "Iskios", position: 0 }),
      makeRealm({ id: "lab", name: "Lab", position: 1 }),
    ]);

    const store = createRealmStore(
      {
        client: hostA.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a", "host-b"]),
        onChooseHost: () => {},
      },
      noopStorage,
    );
    store.start();
    await flush();

    const workCard = store.getSnapshot().realms.find((card) => card.id === RealmId.make("work"));
    expect(workCard).toBeDefined();
    if (workCard !== undefined) store.getSnapshot().switchRealm(workCard);
    expect(store.getSnapshot().activeRealmId).toBe(RealmId.make("work"));

    // Connect host B and switch to its Lab Realm.
    store.setConnection({
      client: hostB.client,
      hostId: "host-b",
      hostName: "Office Mini",
      isReachable: true,
      knownHostKeys: new Set(["host-a", "host-b"]),
      onChooseHost: () => {},
    });
    await flush();

    const labCard = store.getSnapshot().realms.find((card) => card.id === RealmId.make("lab"));
    expect(labCard).toBeDefined();
    if (labCard !== undefined) store.getSnapshot().switchRealm(labCard);
    expect(store.getSnapshot().activeRealmId).toBe(RealmId.make("lab"));
    expect(store.getSnapshot().realms.map((card) => `${card.hostId}/${card.id}`)).toEqual([
      "host-b/iskios",
      "host-b/lab",
      "host-a/iskios",
      "host-a/work",
    ]);

    // Switching back to host A recalls host A's memory-only selection and keeps host B's cards.
    store.setConnection({
      client: hostA.client,
      hostId: "host-a",
      hostName: "Studio Mac",
      isReachable: true,
      knownHostKeys: new Set(["host-a", "host-b"]),
      onChooseHost: () => {},
    });
    await flush();
    expect(store.getSnapshot().activeRealmId).toBe(RealmId.make("work"));
    expect(store.getSnapshot().realms.map((card) => `${card.hostId}/${card.id}`)).toEqual([
      "host-a/iskios",
      "host-a/work",
      "host-b/iskios",
      "host-b/lab",
    ]);

    store.dispose();
    hostA.client.close();
    hostB.client.close();
  });
});
