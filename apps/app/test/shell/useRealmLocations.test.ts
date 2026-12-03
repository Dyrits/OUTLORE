import { MissionId } from "@outlore/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { useRealmLocations } from "../../src/shell/useRealmLocations";
import { connectFakeHost, type FakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const connectHost = async (
  hostId: string,
  realmIds: ReadonlyArray<string>,
  options: Parameters<typeof connectFakeHost>[2] = {},
): Promise<FakeHost> => {
  const host = await connectFakeHost(
    hostId,
    realmIds.map((id, position) => makeRealm({ id, name: id, position })),
    options,
  );
  cleanups.push(() => host.client.close());
  return host;
};

const mountLocations = async (hostId: string, host: FakeHost) => {
  const mounted = await mountRealmWindow({ client: host.client, hostId }, useRealmLocations);
  cleanups.unshift(mounted.unmount);
  return mounted;
};

const openQuest = (id: string) => ({ id: MissionId.make(id), type: "quest" }) as const;

describe("keeping what is open across a host switch", () => {
  it("reopens a host's quest when the owner returns from another host", async () => {
    const studio = await connectHost("studio", ["iskios"]);
    const office = await connectHost("office", ["iskios"]);
    const mounted = await mountLocations("studio", studio);

    await mounted.perform((view) => view.dispatch(openQuest("studio-quest")));
    await mounted.perform((view) => view.chooseHost({ client: office.client, hostId: "office" }));
    expect(mounted.viewOf().location.openMission).toBeNull();
    await mounted.perform((view) => view.chooseHost({ client: studio.client, hostId: "studio" }));

    expect(mounted.viewOf().location.openMission).toBe("studio-quest");
  });

  it("reopens a host's quest when the owner returns before the other host lists its Realms", async () => {
    const studio = await connectHost("studio", ["iskios"]);
    const office = await connectHost("office", ["iskios"], { shouldDeferList: true });
    const mounted = await mountLocations("studio", studio);

    await mounted.perform((view) => view.dispatch(openQuest("studio-quest")));
    await mounted.perform((view) => view.chooseHost({ client: office.client, hostId: "office" }));
    await mounted.perform((view) => view.chooseHost({ client: studio.client, hostId: "studio" }));

    expect(mounted.viewOf().location.openMission).toBe("studio-quest");
  });
});

describe("switching Realm while a restore is pending", () => {
  it("keeps each Realm's own location when another switch lands before the restore shows", async () => {
    const studio = await connectHost("studio", ["iskios", "forge", "lab"]);
    const mounted = await mountLocations("studio", studio);
    await mounted.perform((view) => view.dispatch(openQuest("iskios-quest")));
    await mounted.perform(() => mounted.switchTo("forge"));
    await mounted.perform((view) => view.dispatch(openQuest("forge-quest")));
    await mounted.perform(() => mounted.switchTo("iskios"));

    // The second switch is made by an effect of the very commit that dispatched the first one's restore.
    let hasSwitchedAgain = false;
    mounted.watch((view) => {
      if (hasSwitchedAgain || view.realms.activeRealmId !== "forge") return;
      hasSwitchedAgain = true;
      mounted.switchTo("lab");
    });
    await mounted.perform(() => mounted.switchTo("forge"));
    expect(mounted.viewOf().realms.activeRealmId).toBe("lab");
    expect(mounted.viewOf().location.openMission).toBeNull();
    await mounted.perform(() => mounted.switchTo("forge"));

    expect(mounted.viewOf().location.openMission).toBe("forge-quest");
  });
});

describe("switching Realm from a screen that shows nothing of a Realm", () => {
  it("restores a location of its own on every switch, which is what the phone's pending quest waits for", async () => {
    const studio = await connectHost("studio", ["iskios", "forge"]);
    const mounted = await mountLocations("studio", studio);
    for (const [place, realmId] of [
      ["Home", "forge"],
      ["Chronicle", "iskios"],
      ["Chronicle", "forge"],
    ] as const) {
      await mounted.perform((view) => view.dispatch({ place, type: "place" }));
      const left = mounted.viewOf().location;

      await mounted.perform(() => mounted.switchTo(realmId));

      expect(mounted.viewOf().location).not.toBe(left);
    }
  });
});
