import { describe, expect, it, vi } from "vitest";
import { hasAttentionOf } from "../../src/realms/realmWatchState";
import { connectFakeHost, makeRealm } from "../fixtures/fakeRealmHost";
import { mountRealmWindow } from "../fixtures/mountedRealmWindow";

// The phone app marks the Realms of the computer it is connected to that need the owner (CHG-0990). It still holds no
// watch link to another one (realm-workspaces task 55).

vi.mock("../../src/foundation/browser/page", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/foundation/browser/page")>()),
  isMobileApp: true,
}));

describe("counting what needs the owner in the phone app", () => {
  it("counts each Realm of the connected computer, and counts again after a change", async () => {
    const studio = await connectFakeHost("studio", [
      makeRealm({ id: "iskios", name: "iskios", position: 0 }),
      makeRealm({ id: "garden", name: "garden", position: 1 }),
    ]);
    studio.setInbox("iskios", ["Question", "Unread"]);
    studio.setInbox("garden", ["Unread"]);
    const window = await mountRealmWindow({ client: studio.client, hostId: "studio" }, () => null);
    await window.perform();
    const needing = () => {
      const { needsOwner, realms } = window.viewOf().realms;
      return realms.filter((card) => hasAttentionOf(needsOwner, card)).map((card) => card.id);
    };
    expect(needing()).toEqual(["iskios"]);
    studio.setInbox("garden", ["Suggestion"]);
    await window.perform(() => studio.pushChange());
    expect(needing()).toEqual(["iskios", "garden"]);
    await window.unmount();
  });
});
