import { defaultRealmId, MissionId, RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { initialLocation, navigate } from "../../src/shell/location";
import {
  emptyRealmLocations,
  locationForRealm,
  type RealmPlace,
  realmPlaceKeyOf,
  rememberRealmLocation,
} from "../../src/shell/realmLocations";
import { forgetSentText, rememberUnsentText, unsentTextOf } from "../../src/ui/unsentText";

const forge = RealmId.make("forge");
const iskios: RealmPlace = { hostKey: "this-computer", realmId: defaultRealmId };
const work: RealmPlace = { hostKey: "this-computer", realmId: forge };
const questOpen = navigate(initialLocation(null), { id: MissionId.make("quest-1"), type: "quest" });

describe("keeping a location for each host and Realm", () => {
  it("tells the Realms of one host, and the same Realm of two hosts, apart", () => {
    expect(realmPlaceKeyOf(iskios)).not.toBe(realmPlaceKeyOf(work));
    expect(realmPlaceKeyOf(iskios)).not.toBe(realmPlaceKeyOf({ ...iskios, hostKey: "laptop" }));
  });

  it("starts a Realm never visited on the home screen", () => {
    expect(locationForRealm(emptyRealmLocations, work)).toEqual(initialLocation(null));
  });

  it("brings back what was open in a Realm after the owner visited another", () => {
    const left = rememberRealmLocation(emptyRealmLocations, iskios, questOpen);
    const visited = rememberRealmLocation(left, work, initialLocation(null));
    expect(locationForRealm(visited, iskios)).toEqual(questOpen);
  });

  it("keeps the location of the Realm the owner left even when the other has one too", () => {
    const first = rememberRealmLocation(emptyRealmLocations, iskios, questOpen);
    const second = rememberRealmLocation(
      first,
      work,
      navigate(initialLocation(null), { place: "Chronicle", type: "place" }),
    );
    expect(locationForRealm(second, iskios).openMission).toBe("quest-1");
    expect(locationForRealm(second, work).place).toBe("Chronicle");
  });

  it("puts away the side menu that was open to choose the other Realm", () => {
    const menuOpen = navigate(questOpen, { isOpen: true, type: "menu" });
    const left = rememberRealmLocation(emptyRealmLocations, iskios, menuOpen);
    expect(locationForRealm(left, iskios).isMenuOpen).toBe(false);
    expect(locationForRealm(left, iskios).openMission).toBe("quest-1");
  });

  it("leaves the remembered locations as they were when it remembers another", () => {
    const first = rememberRealmLocation(emptyRealmLocations, iskios, questOpen);
    rememberRealmLocation(first, work, questOpen);
    expect(locationForRealm(first, work)).toEqual(initialLocation(null));
  });
});

describe("switching Realm with a message half typed", () => {
  it("keeps the typed text of an open quest while another Realm shows", () => {
    rememberUnsentText("thread:quest-1", "Draft of the reply");
    const left = rememberRealmLocation(emptyRealmLocations, iskios, questOpen);
    const shown = locationForRealm(left, work);
    expect(shown.openMission).toBeNull();
    expect(unsentTextOf("thread:quest-1")).toBe("Draft of the reply");
    expect(locationForRealm(left, iskios).openMission).toBe("quest-1");
    forgetSentText("thread:quest-1", "Draft of the reply");
  });
});
