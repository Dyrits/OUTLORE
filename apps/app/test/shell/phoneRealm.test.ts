import { defaultRealmId, type MissionId, RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { initialLocation, type Location, navigate } from "../../src/shell/location";
import { followRealm, type PhoneBarMemory } from "../../src/shell/phoneRealm";
import { emptySelection } from "../../src/shell/phoneSelection";

const work = RealmId.make("work");
const homeQuest = "home-quest" as MissionId;
const borderQuest = "border-quest" as MissionId;
const workQuest = "work-quest" as MissionId;
const listed = {
  missions: [
    { id: homeQuest, realmId: defaultRealmId, workspaceId: "home-outpost", workspaceName: "Home" },
    { id: borderQuest, realmId: defaultRealmId, workspaceId: null, workspaceName: null },
    { id: workQuest, realmId: work, workspaceId: "work-outpost", workspaceName: "Work" },
  ],
  workspaces: [
    { id: "home-outpost", realmId: defaultRealmId },
    { id: "work-outpost", realmId: work },
  ],
};
const start = initialLocation(null);
const quest = (missionId: MissionId) => navigate(start, { id: missionId, type: "quest" });
const channel = navigate(start, { listing: { id: "home-outpost", name: "Home" }, type: "channel" });
const unchosen: PhoneBarMemory = { realmId: defaultRealmId, selection: emptySelection };

const follow = (memory: PhoneBarMemory, activeRealmId: RealmId, location: Location) =>
  followRealm(memory, { activeRealmId, listed, location, questDetail: null });

/** Renders the screen in the default Realm, switches Realm, applies the close it asks for, and renders again. */
const switchFrom = (location: Location) => {
  const held = follow(unchosen, defaultRealmId, location).memory;
  const first = follow(held, work, location);
  const next = first.shouldCloseLocation ? navigate(location, { type: "host" }) : location;
  return { first, next, second: follow(first.memory, work, next) };
};

describe("switching the Realm under the phone's bar", () => {
  it("holds nothing of the open quest on the switching render and the ones after it", () => {
    const { first, next, second } = switchFrom(quest(homeQuest));

    expect(first.shouldCloseLocation).toBe(true);
    expect(first.memory.selection).toEqual(emptySelection);
    expect(follow(first.memory, work, quest(homeQuest)).memory).toBe(first.memory);
    expect(next.openMission).toBeNull();
    expect(second.memory).toEqual({ realmId: work, selection: emptySelection });
    expect(follow(second.memory, work, next).memory).toBe(second.memory);
  });

  it("closes an open Borderlands quest of the previous Realm", () => {
    const { first, second } = switchFrom(quest(borderQuest));

    expect(first.shouldCloseLocation).toBe(true);
    expect(second.memory.selection.quest).toBeNull();
  });

  it("closes the previous Realm's Outpost channel", () => {
    const { next, second } = switchFrom(channel);

    expect(next.listedOutpost).toBeNull();
    expect(second.memory.selection.outpost?.id ?? null).toBeNull();
  });

  it("closes the previous Realm's quest kept behind the Workshop", () => {
    const workshop = navigate(quest(homeQuest), { type: "workshop" });

    const { next } = switchFrom(workshop);

    expect(next.workshopReturn).toBeNull();
    expect(next.place).toBe("Settings");
  });

  it("keeps an open quest that belongs to the new Realm", () => {
    const { first } = switchFrom(quest(workQuest));

    expect(first.shouldCloseLocation).toBe(false);
    expect(first.memory.selection.quest).toBe(workQuest);
  });

  it("waits for the listing before deciding what the open screen belongs to", () => {
    const step = followRealm(unchosen, {
      activeRealmId: work,
      listed: null,
      location: quest(homeQuest),
      questDetail: null,
    });

    expect(step.shouldCloseLocation).toBe(false);
    expect(step.memory).toBe(unchosen);
  });

  it("holds nothing of the previous Realm's choices while the listing is still unknown", () => {
    const selected: PhoneBarMemory = {
      realmId: defaultRealmId,
      selection: { errand: null, outpost: { id: "home-outpost", name: "Home" }, quest: homeQuest },
    };

    const step = followRealm(selected, {
      activeRealmId: work,
      listed: null,
      location: quest(homeQuest),
      questDetail: null,
    });

    expect(step.shouldCloseLocation).toBe(false);
    expect(step.memory).toEqual({ realmId: defaultRealmId, selection: emptySelection });
    expect(follow(step.memory, work, quest(homeQuest)).shouldCloseLocation).toBe(true);
  });
});
