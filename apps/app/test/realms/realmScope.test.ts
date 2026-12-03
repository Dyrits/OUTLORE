import { defaultRealmId, RealmId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  channelListingOf,
  creationRealmIdOf,
  emptyQuestRequestOf,
  realmListingOf,
  realmPlacementOf,
} from "../../src/realms/realmScope";

const forge = RealmId.make("forge");
const listed = {
  missions: [
    { id: "old-quest", realmId: void 0 },
    { id: "forge-quest", realmId: forge },
  ],
  workspaces: [
    { id: "old-outpost", realmId: void 0 },
    { id: "forge-outpost", realmId: forge },
  ],
};

describe("listing one Realm's quests and Outposts", () => {
  it("keeps only the quests and Outposts of the Realm", () => {
    const scoped = realmListingOf(listed, forge);
    expect(scoped.missions.map((mission) => mission.id)).toEqual(["forge-quest"]);
    expect(scoped.workspaces.map((workspace) => workspace.id)).toEqual(["forge-outpost"]);
  });

  it("counts a record from before Realms as the default Realm's", () => {
    const scoped = realmListingOf(listed, defaultRealmId);
    expect(scoped.missions.map((mission) => mission.id)).toEqual(["old-quest"]);
    expect(scoped.workspaces.map((workspace) => workspace.id)).toEqual(["old-outpost"]);
  });

  it("keeps the rest of the listing as it was", () => {
    expect(realmListingOf({ ...listed, total: 4 }, forge).total).toBe(4);
  });
});

describe("listing a channel's quests", () => {
  it("shows only the Realm's quests in the Borderlands, which every Realm has its own", () => {
    expect(channelListingOf(listed, null, forge).missions.map((mission) => mission.id)).toEqual(["forge-quest"]);
  });

  it("shows every quest of an Outpost, even one opened from another Realm", () => {
    expect(channelListingOf(listed, "old-outpost", forge)).toBe(listed);
  });
});

describe("naming the Realm of something new", () => {
  it("names the active Realm once the host's card of it is known", () => {
    expect(creationRealmIdOf({ activeRealmId: forge, hasActiveRealmCard: true })).toBe(forge);
    expect(realmPlacementOf(forge)).toEqual({ realmId: forge });
  });

  it("names no Realm before any card of the host is known, so the host chooses its default", () => {
    expect(creationRealmIdOf({ activeRealmId: defaultRealmId, hasActiveRealmCard: false })).toBe(null);
    expect(realmPlacementOf(null)).toEqual({});
  });

  it("places a new Borderlands quest in the Realm given", () => {
    expect(emptyQuestRequestOf({ outpostId: null, realmId: forge, requestId: "request" })).toEqual({
      _tag: "StartEmptyQuest",
      outpostId: null,
      realmId: forge,
      requestId: "request",
    });
  });

  it("leaves a quest of an Outpost to the Realm of that Outpost", () => {
    const outpostId = WorkspaceId.make("outpost");
    expect(emptyQuestRequestOf({ outpostId, realmId: forge, requestId: "request" })).toEqual({
      _tag: "StartEmptyQuest",
      outpostId,
      requestId: "request",
    });
  });
});
