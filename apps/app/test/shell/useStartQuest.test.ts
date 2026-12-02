import type { MissionId } from "@outlore/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { useStartQuest } from "../../src/shell/useStartQuest";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const mountStartQuest = async () => {
  const host = await connectFakeHost("studio", [
    makeRealm({ id: "iskios", name: "Iskios" }),
    makeRealm({ id: "forge", name: "Forge", position: 1 }),
  ]);
  const opened: MissionId[] = [];
  const mounted = await mountRealmWindow({ client: host.client, hostId: "studio" }, () =>
    useStartQuest(host.client, null, (missionId) => opened.push(missionId)),
  );
  cleanups.push(mounted.unmount, () => host.client.close());
  const start = () => mounted.perform((view) => void view.extra.start());
  const answer = () =>
    mounted.perform(() => {
      for (const release of host.deferredStarts) release();
    });
  return { answer, mounted, opened, start };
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
