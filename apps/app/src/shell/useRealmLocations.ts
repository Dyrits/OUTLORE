import { type Dispatch, useEffect, useRef } from "react";
import { hostKeyOf, useRealms } from "../realms";
import type { Location, NavigationEvent } from "./location";
import {
  emptyRealmLocations,
  locationForRealm,
  type RealmLocations,
  type RealmPlace,
  realmPlaceKeyOf,
  rememberRealmLocation,
} from "./realmLocations";

/** The Realm in view, what it shows, and the location a dispatched restore has yet to replace, or null once it has. */
type ShownRealm = {
  readonly location: Location;
  readonly place: RealmPlace;
  readonly replacedLocation: Location | null;
};

/** Keeps what is open in each Realm of each host, so choosing a Realm shows it as it was left and loses nothing of the others. */
export function useRealmLocations(location: Location, dispatch: Dispatch<NavigationEvent>, hostId: string | null) {
  const { activeRealm, activeRealmId, hasActiveRealmCard } = useRealms();
  const hostKey = activeRealm.hostId;
  const chosenHostKey = hostKeyOf(hostId);
  const locations = useRef<RealmLocations>(emptyRealmLocations);
  // The Realm the location in view belongs to; it is not named before a card of the host is known.
  const shown = useRef<ShownRealm | null>(null);
  // Whether the window has left a host, so the next Realm in view gets its own location back, even one of the host left.
  const hasLeftHost = useRef(false);
  useEffect(() => {
    const previous = shown.current;
    const remember = ({ location: left, place }: ShownRealm) => {
      locations.current = rememberRealmLocation(locations.current, place, left);
    };
    // Another host is chosen but the Realms are still the previous one's: the location, already reset, is not theirs.
    if (chosenHostKey !== hostKey) {
      if (previous !== null && !hasLeftHost.current) {
        remember(previous);
        hasLeftHost.current = true;
      }
      return;
    }
    if (!hasActiveRealmCard) return;
    const place: RealmPlace = { hostKey, realmId: activeRealmId };
    const isSamePlace = previous !== null && realmPlaceKeyOf(previous.place) === realmPlaceKeyOf(place);
    if (previous === null || (isSamePlace && !hasLeftHost.current)) {
      // Until a dispatched restore renders, the location in view is still the one the previous Realm showed.
      if (previous?.replacedLocation !== location) shown.current = { location, place, replacedLocation: null };
      return;
    }
    if (!hasLeftHost.current) remember(previous);
    hasLeftHost.current = false;
    const restored = locationForRealm(locations.current, place);
    shown.current = { location: restored, place, replacedLocation: location };
    dispatch({ location: restored, type: "restore" });
  }, [activeRealmId, chosenHostKey, dispatch, hasActiveRealmCard, hostKey, location]);
}
