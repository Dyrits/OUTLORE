import { defaultRealmId, type MissionId, RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { initialLocation, type Location, navigate } from "../../src/shell/location";
import { followRealm } from "../../src/shell/phoneRealm";

const work = RealmId.make("work");
const homeQuest = "home-quest" as MissionId;
const borderQuest = "border-quest" as MissionId;
const workQuest = "work-quest" as MissionId;
const listed = {
  missions: [{ id: homeQuest, realmId: defaultRealmId }, { id: borderQuest }, { id: workQuest, realmId: work }],
  workspaces: [
    { id: "home-outpost", realmId: defaultRealmId },
    { id: "work-outpost", realmId: work },
  ],
};
const start = initialLocation(null);
const quest = (missionId: MissionId) => navigate(start, { id: missionId, type: "quest" });
const channel = navigate(start, { listing: { id: "home-outpost", name: "Home" }, type: "channel" });

/** Switches from the default Realm to Work with the screen on show. */
const switchFrom = (location: Location) => followRealm(defaultRealmId, { activeRealmId: work, listed, location });

describe("switching the Realm on a phone", () => {
  it("asks for nothing while the Realm stays", () => {
    const step = followRealm(defaultRealmId, { activeRealmId: defaultRealmId, listed, location: quest(homeQuest) });

    expect(step).toEqual({ realmId: defaultRealmId, shouldCloseLocation: false });
  });

  it.each([
    ["an open quest", quest(homeQuest)],
    ["an open Borderlands quest, which names no Realm", quest(borderQuest)],
    ["an Outpost's channel", channel],
    ["a quest kept behind the Workshop", navigate(quest(homeQuest), { type: "workshop" })],
  ])("closes the previous Realm's screen: %s", (_, location) => {
    expect(switchFrom(location)).toEqual({ realmId: defaultRealmId, shouldCloseLocation: true });
  });

  it("takes the new Realm once the screen it asked to close is gone", () => {
    const closed = navigate(quest(homeQuest), { type: "host" });

    expect(switchFrom(closed)).toEqual({ realmId: work, shouldCloseLocation: false });
  });

  it("keeps an open quest that belongs to the new Realm, and a tab's list", () => {
    const kept = { realmId: work, shouldCloseLocation: false };

    expect(switchFrom(quest(workQuest))).toEqual(kept);
    expect(switchFrom(navigate(start, { place: "Outposts", type: "place" }))).toEqual(kept);
  });

  it("waits for the listing before deciding what the screen belongs to", () => {
    const step = followRealm(defaultRealmId, { activeRealmId: work, listed: null, location: quest(homeQuest) });

    expect(step).toEqual({ realmId: defaultRealmId, shouldCloseLocation: false });
  });
});
