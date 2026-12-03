import type { RealmId } from "@outlore/contracts";
import { initialLocation, type Location } from "./location";

// What each Realm of each host had open when the owner left it, so a Crest shows that Realm as it was (realm-workspaces).

/** A Realm on a host: the key of the host and the Realm's identifier on it. */
export type RealmPlace = { readonly hostKey: string; readonly realmId: RealmId };

/** The locations left behind, one for each Realm of each host. */
export type RealmLocations = ReadonlyMap<string, Location>;

/** No Realm has been left yet. */
export const emptyRealmLocations: RealmLocations = new Map();

/** The key under which a Realm's location is kept; a Realm identifier is only unique on its own host. */
export const realmPlaceKeyOf = ({ hostKey, realmId }: RealmPlace): string => `${hostKey}\n${realmId}`;

/** The locations with this Realm's replaced, its side menu put away, and the earlier ones left as they were. */
export const rememberRealmLocation = (
  locations: RealmLocations,
  place: RealmPlace,
  location: Location,
): RealmLocations => new Map(locations).set(realmPlaceKeyOf(place), { ...location, isMenuOpen: false });

/** What to show for a Realm: what was open when it was left, or the home screen when it was never visited. */
export const locationForRealm = (locations: RealmLocations, place: RealmPlace): Location =>
  locations.get(realmPlaceKeyOf(place)) ?? initialLocation(null);
