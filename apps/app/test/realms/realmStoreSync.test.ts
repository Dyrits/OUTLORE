import { RealmId, type RealmTheme } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { themeStorageKeys } from "../../src/foundation/themeContext";
import { createMemoryCardStorage, readCachedRealmCards } from "../../src/realms/realmCards";
import { createRealmStore } from "../../src/realms/realmStore";
import type { RealmStoreConnection } from "../../src/realms/realmStoreTypes";
import { connectFakeHost, type FakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";

const iskios = makeRealm({ id: "iskios", name: "Iskios", position: 0 });
const work = makeRealm({ id: "work", name: "Work", position: 1 });
const oneTheme: RealmTheme = { _tag: "Classic", name: "One" };

const connectionTo = (host: FakeHost): RealmStoreConnection => ({
  client: host.client,
  hostId: "host-a",
  hostName: "Studio Mac",
  isReachable: true,
  knownHostKeys: new Set(["host-a"]),
  onChooseHost: () => {},
});

/** A device that still holds a theme from before Realms and refuses every write. */
const readOnlyLegacyStorage = {
  getItem: (key: string) => (key === themeStorageKeys.theme ? "one" : null),
  setItem: () => {},
};

const updatesOf = (host: FakeHost) =>
  host.requests.flatMap((request) => (request._tag === "UpdateRealm" ? [request] : []));

const startStore = async (host: FakeHost, storage = createMemoryCardStorage()) => {
  const store = createRealmStore(connectionTo(host), storage);
  store.start();
  await flush();
  return store;
};

const switchTo = (store: ReturnType<typeof createRealmStore>, id: string) => {
  const card = store.getSnapshot().realms.find((candidate) => candidate.id === RealmId.make(id));
  if (card === undefined) throw new Error(`No card ${id}.`);
  store.getSnapshot().switchRealm(card);
};

describe("keeping only host-confirmed Realms in the offline cache", () => {
  it("leaves a rejected theme out of the cache when another Realm's update succeeds meanwhile", async () => {
    const host = await connectFakeHost("host-a", [iskios, work], { shouldDeferUpdate: true });
    const storage = createMemoryCardStorage();
    const store = await startStore(host, storage);

    store.getSnapshot().updateActiveTheme(oneTheme);
    switchTo(store, "work");
    store.getSnapshot().updateActiveLook("Dark");
    await flush();
    host.deferredUpdates[1]?.resolve();
    await flush();
    host.deferredUpdates[0]?.reject();
    await flush();

    expect(readCachedRealmCards(storage).map((card) => ({ id: card.id, look: card.look, theme: card.theme }))).toEqual([
      { id: "iskios", look: "System", theme: iskios.theme },
      { id: "work", look: "Dark", theme: work.theme },
    ]);
    store.dispose();
    host.client.close();
  });
});

describe("applying Realm lists in the order they were asked for", () => {
  it("ignores a list answer that a newer request has superseded", async () => {
    const host = await connectFakeHost("host-a", [iskios], { shouldDeferList: true });
    const store = await startStore(host);

    host.setRealms([{ ...iskios, name: "Renamed" }]);
    host.pushChange();
    await flush();
    expect(host.deferredLists).toHaveLength(2);
    host.deferredLists[1]?.();
    await flush();
    host.deferredLists[0]?.();
    await flush();

    expect(store.getSnapshot().activeRealm.name).toBe("Renamed");
    store.dispose();
    host.client.close();
  });
});

describe("reconciling an appearance answer that arrives after a newer one failed", () => {
  it("shows the older success once no newer request is in flight", async () => {
    const host = await connectFakeHost("host-a", [work], { shouldDeferUpdate: true });
    const store = await startStore(host);

    store.getSnapshot().updateActiveLook("Dark");
    store.getSnapshot().updateActiveLook("Light");
    await flush();
    host.deferredUpdates[1]?.reject();
    await flush();
    host.deferredUpdates[0]?.resolve();
    await flush();

    expect(store.getSnapshot().activeRealm.look).toBe("Dark");
    store.dispose();
    host.client.close();
  });
});

describe("reporting an appearance failure", () => {
  it("shows it only while the Realm it concerns is active", async () => {
    const host = await connectFakeHost("host-a", [iskios, work], { shouldRejectUpdate: true });
    const store = await startStore(host);

    store.getSnapshot().updateActiveLook("Dark");
    await flush();
    switchTo(store, "work");
    expect(store.getSnapshot().appearanceFailure).toBeNull();

    switchTo(store, "iskios");
    expect(store.getSnapshot().appearanceFailure).toContain("Iskios kept its appearance");
    store.dispose();
    host.client.close();
  });
});

describe("knowing whether the host has listed the active Realm", () => {
  it("is false for a stand-in Realm until the host's list answers", async () => {
    const host = await connectFakeHost("host-a", [work], { shouldDeferList: true });
    const store = await startStore(host);
    expect(store.getSnapshot().isActiveRealmListed).toBe(false);

    host.deferredLists[0]?.();
    await flush();

    expect(store.getSnapshot().isActiveRealmListed).toBe(true);
    store.dispose();
    host.client.close();
  });
});

describe("adopting the device theme only once", () => {
  it("asks the host to apply it only while Iskios still has its seeded appearance", async () => {
    const host = await connectFakeHost("host-a", [iskios]);
    const store = await startStore(host, createMemoryCardStorage({ [themeStorageKeys.theme]: "one" }));

    expect(updatesOf(host).map((request) => request.shouldRequireSeededAppearance)).toEqual([true]);
    store.dispose();
    host.client.close();
  });

  it("does not adopt again when storage refuses the completion marker", async () => {
    const host = await connectFakeHost("host-a", [iskios]);
    const store = await startStore(host, readOnlyLegacyStorage);

    host.setRealms([iskios]);
    host.pushChange();
    await flush();

    expect(updatesOf(host)).toHaveLength(1);
    store.dispose();
    host.client.close();
  });

  it("remembers a skipped check when storage refuses the completion marker", async () => {
    const host = await connectFakeHost("host-a", [{ ...iskios, look: "Dark" }]);
    const store = await startStore(host, readOnlyLegacyStorage);

    host.setRealms([iskios]);
    host.pushChange();
    await flush();

    expect(updatesOf(host)).toHaveLength(0);
    store.dispose();
    host.client.close();
  });

  it("tries again after the host refuses the adoption", async () => {
    const host = await connectFakeHost("host-a", [iskios], { shouldRejectUpdate: true });
    const store = await startStore(host, readOnlyLegacyStorage);

    host.pushChange();
    await flush();

    expect(updatesOf(host)).toHaveLength(2);
    store.dispose();
    host.client.close();
  });

  it("lets a choice the owner made meanwhile stand over a late adoption answer", async () => {
    const host = await connectFakeHost("host-a", [iskios], { shouldDeferUpdate: true });
    const storage = createMemoryCardStorage({ [themeStorageKeys.theme]: "one" });
    const store = await startStore(host, storage);

    store.getSnapshot().updateActiveTheme({ _tag: "Classic", name: "Flexoki" });
    await flush();
    host.deferredUpdates[1]?.resolve();
    await flush();
    host.deferredUpdates[0]?.resolve();
    await flush();

    expect(store.getSnapshot().activeRealm.theme).toEqual({ _tag: "Classic", name: "Flexoki" });
    expect(readCachedRealmCards(storage)[0]?.theme).toEqual({ _tag: "Classic", name: "Flexoki" });
    store.dispose();
    host.client.close();
  });

  it("does not retry a refused adoption after the owner chose an appearance", async () => {
    const host = await connectFakeHost("host-a", [iskios], { shouldDeferUpdate: true });
    const store = await startStore(host, createMemoryCardStorage({ [themeStorageKeys.theme]: "one" }));

    host.deferredUpdates[0]?.reject();
    await flush();
    store.getSnapshot().updateActiveLook("Dark");
    await flush();
    host.deferredUpdates[1]?.resolve();
    await flush();
    host.setRealms([iskios]);
    host.pushChange();
    await flush();

    expect(updatesOf(host)).toHaveLength(2);
    store.dispose();
    host.client.close();
  });
});
