import { type Dispatch, useEffect, useRef } from "react";
import { useRealms } from "../realms";
import type { Location, NavigationEvent } from "./location";
import {
  emptyRealmLocations,
  locationForRealm,
  type RealmLocations,
  type RealmPlace,
  realmPlaceKeyOf,
  rememberRealmLocation,
} from "./realmLocations";

/** Keeps what is open in each Realm of each host, so choosing a Realm shows it as it was left and loses nothing of the others. */
export function useRealmLocations(location: Location, dispatch: Dispatch<NavigationEvent>) {
  const { activeRealm, activeRealmId, hasActiveRealmCard } = useRealms();
  const hostKey = activeRealm.hostId;
  const locations = useRef<RealmLocations>(emptyRealmLocations);
  // The Realm the location in view belongs to; it is not named before a card of the host is known.
  const shown = useRef<{ location: Location; place: RealmPlace } | null>(null);
  useEffect(() => {
    if (!hasActiveRealmCard) return;
    const place: RealmPlace = { hostKey, realmId: activeRealmId };
    const placeKey = realmPlaceKeyOf(place);
    const previous = shown.current;
    if (previous === null || realmPlaceKeyOf(previous.place) === placeKey) {
      shown.current = { location, place };
      return;
    }
    locations.current = rememberRealmLocation(locations.current, previous.place, previous.location);
    shown.current = { location, place };
    dispatch({ location: locationForRealm(locations.current, place), type: "restore" });
  }, [activeRealmId, dispatch, hasActiveRealmCard, hostKey, location]);
}
