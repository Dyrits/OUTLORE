import { afterEach, describe, expect, it } from "vitest";
import { useRealmSelection } from "../../src/realms/useRealmSelection";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const connectHost = async (hostId: string) => {
  const host = await connectFakeHost(hostId, [
    makeRealm({ id: "iskios", name: "Iskios" }),
    makeRealm({ id: "forge", name: "Forge", position: 1 }),
  ]);
  cleanups.push(() => host.client.close());
  return host;
};

const mountSelection = async () => {
  const studio = await connectHost("studio");
  const mounted = await mountRealmWindow({ client: studio.client, hostId: "studio" }, () =>
    useRealmSelection<string>(),
  );
  cleanups.unshift(mounted.unmount);
  await mounted.perform((view) => view.extra[1]("entry-1"));
  return mounted;
};

describe("holding what is selected in a Realm", () => {
  it("shows nothing selected while another Realm is in view, and the selection again on return", async () => {
    const mounted = await mountSelection();
    await mounted.perform(() => mounted.switchTo("forge"));
    expect(mounted.viewOf().extra[0]).toBeNull();
    await mounted.perform(() => mounted.switchTo("iskios"));
    expect(mounted.viewOf().extra[0]).toBe("entry-1");
  });

  it("shows nothing selected in the Realm of the same identifier on another host", async () => {
    const office = await connectHost("office");
    const mounted = await mountSelection();
    await mounted.perform((view) => view.chooseHost({ client: office.client, hostId: "office" }));
    expect(mounted.viewOf().realms.activeRealmId).toBe("iskios");
    expect(mounted.viewOf().extra[0]).toBeNull();
  });

  it("drops the selection when it is cleared", async () => {
    const mounted = await mountSelection();
    await mounted.perform((view) => view.extra[1](null));
    expect(mounted.viewOf().extra[0]).toBeNull();
  });
});
