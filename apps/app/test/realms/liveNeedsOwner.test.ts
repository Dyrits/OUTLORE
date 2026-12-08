import { describe, expect, it } from "vitest";
import { followedClientOf } from "../../src/realms/liveNeedsOwner";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

// What the Realm context says of the connected host's Realms that need the owner (realm-workspaces task 56): the Inbox
// rows other than Unread, the count a watch link tells of another host.

const hostOf = async (hostId: string, realmIds: ReadonlyArray<string>) =>
  connectFakeHost(
    hostId,
    realmIds.map((id, position) => makeRealm({ id, name: id, position })),
  );

const noExtra = () => null;

describe("counting what needs the owner on the connected host", () => {
  it("counts each Realm's Inbox rows other than Unread", async () => {
    const studio = await hostOf("studio", ["iskios", "garden"]);
    studio.setInbox("iskios", ["Question", "Unread", "Failure"]);
    studio.setInbox("garden", ["Unread"]);
    const window = await mountRealmWindow({ client: studio.client, hostId: "studio" }, noExtra);
    await window.perform();
    expect(Object.fromEntries(window.viewOf().realms.needsOwner)).toEqual({ "studio/garden": 0, "studio/iskios": 2 });
    await window.unmount();
  });

  it("counts again after a change", async () => {
    const studio = await hostOf("studio", ["iskios"]);
    const window = await mountRealmWindow({ client: studio.client, hostId: "studio" }, noExtra);
    await window.perform();
    console.log("DBG", [...window.viewOf().realms.needsOwner]);
    expect(window.viewOf().realms.needsOwner.get("studio/iskios")).toBe(0);
    studio.setInbox("iskios", ["Suggestion"]);
    await window.perform(() => studio.pushChange());
    expect(window.viewOf().realms.needsOwner.get("studio/iskios")).toBe(1);
    await window.unmount();
  });

  it("stops showing a Realm's count once the host fails to read its Inbox", async () => {
    const studio = await hostOf("studio", ["iskios"]);
    studio.setInbox("iskios", ["Question"]);
    const window = await mountRealmWindow({ client: studio.client, hostId: "studio" }, noExtra);
    await window.perform();
    expect(window.viewOf().realms.needsOwner.get("studio/iskios")).toBe(1);
    studio.setInbox("iskios", null);
    await window.perform(() => studio.pushChange());
    expect(window.viewOf().realms.needsOwner.has("studio/iskios")).toBe(false);
    await window.unmount();
  });

  it("shows nothing of the host left behind once another is selected without a watch link", async () => {
    const studio = await hostOf("studio", ["iskios"]);
    studio.setInbox("iskios", ["Question"]);
    const laptop = await hostOf("laptop", ["iskios"]);
    const window = await mountRealmWindow({ client: studio.client, hostId: "studio" }, noExtra);
    await window.perform();
    expect(window.viewOf().realms.needsOwner.get("studio/iskios")).toBe(1);
    // Both hosts hold an `iskios`: no commit may show the one's count on the other's Crest.
    const seen = new Set<number | undefined>();
    window.watch((view) => seen.add(view.realms.needsOwner.get("laptop/iskios")));
    await window.perform((view) => view.chooseHost({ client: laptop.client, hostId: "laptop" }));
    await window.perform();
    expect(seen.has(1)).toBe(false);
    expect(Object.fromEntries(window.viewOf().realms.needsOwner)).toEqual({ "laptop/iskios": 0 });
    await window.unmount();
  });

  it("reads no Inbox in the phone app, over a dropped link, or from a client still on another host", async () => {
    const studio = await hostOf("studio", ["iskios"]);
    const input = { client: studio.client, hostKey: "studio", isMobileApp: false, isReachable: true };
    expect(followedClientOf(input)).toBe(studio.client);
    expect(followedClientOf({ ...input, isMobileApp: true })).toBeNull();
    expect(followedClientOf({ ...input, isReachable: false })).toBeNull();
    expect(followedClientOf({ ...input, hostKey: "laptop" })).toBeNull();
  });
});
