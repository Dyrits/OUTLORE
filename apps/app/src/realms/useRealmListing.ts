import type { ListMissions } from "@outlore/contracts";
import { useMemo } from "react";
import type { ServiceClient } from "../foundation/client";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "./realmContext";
import { realmListingOf } from "./realmScope";

type ListingRequest = typeof ListMissions.Type;

/** Reads a host's quests and Outposts, keeping only the active Realm's. */
export function useRealmListing(client: ServiceClient, request: ListingRequest | null) {
  const { activeRealmId } = useRealms();
  const query = useServiceQuery(client, request);
  const data = useMemo(
    () => (query.data === null ? null : realmListingOf(query.data, activeRealmId)),
    [activeRealmId, query.data],
  );
  return { ...query, data };
}
