import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { createMemoryCardStorage, saveHostRealmCards } from "../../src/realms/realmCards";
import { createRealmStore } from "../../src/realms/realmStore";
import type { RealmStoreConnection } from "../../src/realms/realmStoreTypes";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";

const hostBRealms = [
  makeRealm({ id: "iskios", name: "Iskios", position: 0 }),
  makeRealm({ id: "lab", name: "Lab", position: 1 }),
];

describe("switching to a Realm of another host", () => {
  it("opens a non-first Realm chosen from this host once the other host connects, and again after a restart", async () => {
    const hostA = await connectFakeHost("host-a", [makeRealm({ id: "iskios", name: "Iskios" })]);
    const hostB = await connectFakeHost("host-b", hostBRealms);
    const storage = createMemoryCardStorage();
    saveHostRealmCards("host-b", "Office Mini", hostBRealms, storage);
    const chosenHosts: Array<string | null> = [];
    const onA: RealmStoreConnection = {
      client: hostA.client,
      hostId: "host-a",
      hostName: "Studio Mac",
      isReachable: true,
      knownHostKeys: new Set(["host-a", "host-b"]),
      onChooseHost: (hostId) => chosenHosts.push(hostId),
    };
    const store = createRealmStore(onA, storage);
    store.start();
    await flush();

    const lab = store.getSnapshot().realms.find((card) => card.hostId === "host-b" && card.id === RealmId.make("lab"));
    if (lab !== undefined) store.getSnapshot().switchRealm(lab);
    expect(chosenHosts).toEqual(["host-b"]);
    // The window first holds host B with host A's closing link, then with none, then with host B's own.
    const toB = { ...onA, hostId: "host-b", hostName: "Office Mini" };
    store.setConnection(toB);
    store.setConnection({ ...toB, client: null });
    store.setConnection({ ...toB, client: hostB.client });
    await flush();

    expect(`${store.getSnapshot().activeRealm.hostId}/${store.getSnapshot().activeRealmId}`).toBe("host-b/lab");
    const restarted = createRealmStore({ ...toB, client: hostB.client }, storage);
    restarted.start();
    await flush();
    expect(restarted.getSnapshot().activeRealmId).toBe(RealmId.make("lab"));
    store.dispose();
    restarted.dispose();
    hostA.client.close();
    hostB.client.close();
  });
});

describe("marking the Realm in view for a request on its way", () => {
  it("stops counting it as in view once another host is chosen, before the window has rendered that choice", async () => {
    const host = await connectFakeHost("host-a", [makeRealm({ id: "iskios", name: "Iskios" })]);
    let chosenHost: string | null = "host-a";
    const store = createRealmStore(
      {
        client: host.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a", "host-b"]),
        onChooseHost: () => {},
        readChosenHostId: () => chosenHost,
      },
      createMemoryCardStorage(),
    );
    store.start();
    await flush();
    const isStartingRealmInView = store.getSnapshot().markActiveRealm();

    // The window has not handed the store the new connection yet, as between a choice and the effect that follows its render.
    chosenHost = "host-b";
    expect(isStartingRealmInView()).toBe(false);
    chosenHost = "host-a";
    expect(isStartingRealmInView()).toBe(true);
    store.dispose();
    host.client.close();
  });
});
