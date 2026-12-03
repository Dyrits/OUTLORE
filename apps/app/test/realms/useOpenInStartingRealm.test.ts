import { afterEach, describe, expect, it } from "vitest";
import { useOpenInStartingRealm } from "../../src/realms";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const mountRefusedRequest = async () => {
  const host = await connectFakeHost("studio", [
    makeRealm({ id: "iskios", name: "Iskios" }),
    makeRealm({ id: "forge", name: "Forge", position: 1 }),
  ]);
  const mounted = await mountRealmWindow({ client: host.client, hostId: "studio" }, () => useOpenInStartingRealm());
  cleanups.push(mounted.unmount, () => host.client.close());
  const refusals: unknown[] = [];
  const pending: Array<(reason: unknown) => void> = [];
  const send = () =>
    mounted.perform((view) => {
      const creation = new Promise<never>((_resolve, reject) => pending.push(reject));
      void view.extra(
        creation,
        () => {},
        (reason) => refusals.push(reason),
      );
    });
  const refuse = () =>
    mounted.perform(() => {
      for (const reject of pending) reject("refused");
    });
  return { mounted, refusals, refuse, send };
};

describe("reporting a refusal once the host has answered", () => {
  it("reports it while the Realm the request was sent from is in view", async () => {
    const { refusals, refuse, send } = await mountRefusedRequest();
    await send();
    await refuse();
    expect(refusals).toEqual(["refused"]);
  });

  it("reports nothing when another Realm is in view by then", async () => {
    const { mounted, refusals, refuse, send } = await mountRefusedRequest();
    await send();
    await mounted.perform(() => mounted.switchTo("forge"));
    await refuse();
    expect(refusals).toEqual([]);
  });
});
