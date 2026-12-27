import { defaultRealmId, type MissionId, type RealmId } from "@outlore/contracts";
import type { Location } from "./location";

// The phone across Realms: switching the Realm closes what the previous one had open (ADR 0030).

type Placed = { readonly realmId?: RealmId };

type Listing = {
  readonly missions: ReadonlyArray<Placed & { readonly id: MissionId }>;
  readonly workspaces: ReadonlyArray<Placed & { readonly id: string }>;
};

/** The Realm's own quests and Outposts, one with no Realm named belonging to the default Realm. */
const listingOf = (listing: Listing, realmId: RealmId): Listing => {
  const isInRealm = (item: Placed) => (item.realmId ?? defaultRealmId) === realmId;
  return { missions: listing.missions.filter(isInRealm), workspaces: listing.workspaces.filter(isInRealm) };
};

const showsOutside = (location: Location, realm: Listing): boolean => {
  const { listedOutpost, openMission, place, workshopReturn } = location;
  if (workshopReturn !== null && showsOutside(workshopReturn, realm)) return true;
  if (openMission !== null) return !realm.missions.some((mission) => mission.id === openMission);
  const outpostId = place === "Channel" ? (listedOutpost?.id ?? null) : null;
  return outpostId !== null && !realm.workspaces.some((workspace) => workspace.id === outpostId);
};

/**
 * What a switch of Realm asks of the screen on show: `realmId` is the Realm the screen has been checked against, and
 * `shouldCloseLocation` says the new Realm's listing shows the screen belongs to the previous one. The new Realm is
 * taken only once the screen holds nothing of the old one, so nothing is left behind while the listing loads.
 */
export const followRealm = (
  realmId: RealmId,
  screen: { readonly activeRealmId: RealmId; readonly listed: Listing | null; readonly location: Location },
): { readonly realmId: RealmId; readonly shouldCloseLocation: boolean } => {
  const { activeRealmId, listed, location } = screen;
  if (realmId === activeRealmId) return { realmId, shouldCloseLocation: false };
  // Nothing is decided before the listing arrives.
  if (listed === null) return { realmId, shouldCloseLocation: false };
  if (showsOutside(location, listingOf(listed, activeRealmId))) return { realmId, shouldCloseLocation: true };
  return { realmId: activeRealmId, shouldCloseLocation: false };
};
