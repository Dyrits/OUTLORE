import type { MissionId } from "@outlore/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryCardStorage } from "../../src/realms/realmCards";
import { useStartAndOpenQuest } from "../../src/shell/useStartAndOpenQuest";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const mount = async (options: { readonly shouldRejectStart?: boolean } = {}) => {
  const host = await connectFakeHost("studio", [makeRealm({ id: "iskios", name: "Iskios" })], options);
  const mounted = await mountRealmWindow(
    { client: host.client, hostId: "studio" },
    () => useStartAndOpenQuest(host.client),
    createMemoryCardStorage(),
  );
  cleanups.push(mounted.unmount, () => host.client.close());
  const starts = () => host.requests.filter((request) => request._tag === "StartEmptyQuest");
  return { host, mounted, starts };
};

describe("starting a quest and opening it", () => {
  it("starts one quest when asked again before the host answers", async () => {
    const { host, mounted, starts } = await mount();
    const opened: MissionId[] = [];
    const start = () =>
      mounted.perform((view) => void view.extra.startAndOpen(null, { open: (id) => opened.push(id) }));
    await start();
    expect(mounted.viewOf().extra.isStarting).toBe(true);
    await start();
    await mounted.perform(() => {
      for (const release of host.deferredStarts) release();
    });
    expect(starts()).toHaveLength(1);
    expect(opened).toEqual(["quest-1"]);
    expect(mounted.viewOf().extra.isStarting).toBe(false);
  });

  it("answers a dropped start only when the one on its way is answered", async () => {
    const { host, mounted } = await mount();
    const answered: string[] = [];
    const start = (name: string) =>
      mounted.perform((view) => {
        void view.extra.startAndOpen(null, { open: () => {} }).then(() => answered.push(name));
      });
    await start("first");
    await start("second");
    expect(answered).toEqual([]);
    await mounted.perform(() => {
      for (const release of host.deferredStarts) release();
    });
    expect(answered).toEqual(["first", "second"]);
  });

  it("rejects with the refusal when the caller gives no one to hear it", async () => {
    const { mounted } = await mount({ shouldRejectStart: true });
    let refusal: unknown = null;
    await mounted.perform((view) => {
      view.extra.startAndOpen(null, { open: () => {} }).catch((reason: unknown) => {
        refusal = reason;
      });
    });
    expect(String(refusal)).toContain("No room for a quest");
    expect(mounted.viewOf().extra.isStarting).toBe(false);
  });
});
