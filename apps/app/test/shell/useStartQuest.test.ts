import { type MissionId, RealmId } from "@outlore/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { saveActiveRealmForHost } from "../../src/realms/activeRealms";
import { createMemoryCardStorage } from "../../src/realms/realmCards";
import { useStartQuest } from "../../src/shell/useStartQuest";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const mountStartQuest = async (options: { readonly rememberedRealm?: string } = {}) => {
  const storage = createMemoryCardStorage();
  const { rememberedRealm } = options;
  if (rememberedRealm !== undefined) saveActiveRealmForHost("studio", RealmId.make(rememberedRealm), storage, {});
  // A window with a remembered Realm hears the host's Realms only when the test releases them.
  const host = await connectFakeHost(
    "studio",
    [makeRealm({ id: "iskios", name: "Iskios" }), makeRealm({ id: "forge", name: "Forge", position: 1 })],
    { shouldDeferList: rememberedRealm !== undefined },
  );
  const opened: MissionId[] = [];
  const mounted = await mountRealmWindow(
    { client: host.client, hostId: "studio" },
    () => useStartQuest(host.client, null, (missionId) => opened.push(missionId)),
    storage,
  );
  cleanups.push(mounted.unmount, () => host.client.close());
  const start = () => mounted.perform((view) => void view.extra.start());
  const answer = () =>
    mounted.perform(() => {
      for (const release of host.deferredStarts) release();
    });
  const list = () =>
    mounted.perform(() => {
      for (const release of host.deferredLists) release();
    });
  return { answer, host, list, mounted, opened, start };
};

describe("opening a quest once the host has started it", () => {
  it("opens the quest while the Realm it started in is in view", async () => {
    const { answer, opened, start } = await mountStartQuest();
    await start();
    await answer();
    expect(opened).toEqual(["quest-1"]);
  });

  it("opens nothing when another Realm is in view by then", async () => {
    const { answer, mounted, opened, start } = await mountStartQuest();
    await start();
    await mounted.perform(() => mounted.switchTo("forge"));
    await answer();
    expect(opened).toEqual([]);
    expect(mounted.viewOf().extra.isStarting).toBe(false);
  });

  it("opens the quest when the owner has come back to the Realm it started in", async () => {
    const { answer, mounted, opened, start } = await mountStartQuest();
    await start();
    await mounted.perform(() => mounted.switchTo("forge"));
    await mounted.perform(() => mounted.switchTo("iskios"));
    await answer();
    expect(opened).toEqual(["quest-1"]);
  });
});

describe("reporting a start the host refuses", () => {
  it("tells the caller, and keeps the refusal until it is dismissed", async () => {
    const host = await connectFakeHost("studio", [makeRealm({ id: "iskios", name: "Iskios" })], {
      shouldRejectStart: true,
    });
    let refusals = 0;
    const mounted = await mountRealmWindow({ client: host.client, hostId: "studio" }, () =>
      useStartQuest(
        host.client,
        null,
        () => {},
        () => {
          refusals += 1;
        },
      ),
    );
    cleanups.push(mounted.unmount, () => host.client.close());

    await mounted.perform((view) => void view.extra.start());
    expect(refusals).toBe(1);
    expect(mounted.viewOf().extra.failure).toContain("No room for a quest");

    await mounted.perform((view) => view.extra.dismissFailure());
    expect(mounted.viewOf().extra.failure).toBeNull();
  });

  it("says nothing of a start refused after the owner moved past it, unless they asked again", async () => {
    const host = await connectFakeHost("studio", [makeRealm({ id: "iskios", name: "Iskios" })], {
      shouldDeferRefusal: true,
      shouldRejectStart: true,
    });
    const mounted = await mountRealmWindow({ client: host.client, hostId: "studio" }, () =>
      useStartQuest(host.client, null, () => {}),
    );
    cleanups.push(mounted.unmount, () => host.client.close());
    let released = 0;
    const release = () =>
      mounted.perform(() => {
        for (const refusal of host.deferredStarts.slice(released)) refusal();
        released = host.deferredStarts.length;
      });

    await mounted.perform((view) => void view.extra.start());
    await mounted.perform((view) => view.extra.dismissFailure());
    await release();
    expect(mounted.viewOf().extra.failure).toBeNull();

    await mounted.perform((view) => void view.extra.start());
    await mounted.perform((view) => view.extra.dismissFailure());
    await mounted.perform((view) => void view.extra.start());
    await release();
    expect(mounted.viewOf().extra.failure).toContain("No room for a quest");
  });

  it("says nothing once another Realm is in view", async () => {
    const host = await connectFakeHost(
      "studio",
      [makeRealm({ id: "iskios", name: "Iskios" }), makeRealm({ id: "forge", name: "Forge", position: 1 })],
      { shouldDeferRefusal: true, shouldRejectStart: true },
    );
    let refusals = 0;
    const mounted = await mountRealmWindow({ client: host.client, hostId: "studio" }, () =>
      useStartQuest(
        host.client,
        null,
        () => {},
        () => {
          refusals += 1;
        },
      ),
    );
    cleanups.push(mounted.unmount, () => host.client.close());

    await mounted.perform((view) => void view.extra.start());
    await mounted.perform(() => mounted.switchTo("forge"));
    await mounted.perform(() => {
      for (const release of host.deferredStarts) release();
    });
    expect(refusals).toBe(0);
    expect(mounted.viewOf().extra.failure).toBeNull();
    expect(mounted.viewOf().extra.isStarting).toBe(false);
  });
});

describe("starting a Borderlands quest before the host has listed its Realms", () => {
  it("sends nothing while the Realm in view stands in for the remembered one, and starts there once listed", async () => {
    const { host, list, mounted, start } = await mountStartQuest({ rememberedRealm: "forge" });
    const starts = () => host.requests.filter((request) => request._tag === "StartEmptyQuest");
    await start();
    expect(starts()).toEqual([]);
    expect(mounted.viewOf().extra.failure).toBe(
      "This host's Realms are still loading. Start the quest again in a moment.",
    );
    await list();
    await start();
    expect(starts()).toMatchObject([{ realmId: "forge" }]);
  });

  it("reads the Realms again at a refusal, so a retry succeeds after the first read failed", async () => {
    const storage = createMemoryCardStorage();
    saveActiveRealmForHost("studio", RealmId.make("forge"), storage, {});
    const host = await connectFakeHost(
      "studio",
      [makeRealm({ id: "iskios", name: "Iskios" }), makeRealm({ id: "forge", name: "Forge", position: 1 })],
      { refusedListCount: 1 },
    );
    const mounted = await mountRealmWindow(
      { client: host.client, hostId: "studio" },
      () => useStartQuest(host.client, null, () => {}),
      storage,
    );
    cleanups.push(mounted.unmount, () => host.client.close());
    const start = () => mounted.perform((view) => void view.extra.start());

    await start();
    expect(host.requests.filter((request) => request._tag === "StartEmptyQuest")).toEqual([]);
    await start();
    expect(host.requests.filter((request) => request._tag === "StartEmptyQuest")).toMatchObject([{ realmId: "forge" }]);
  });
});
