import type { ListMissions } from "@outlore/contracts";
import { useMemo } from "react";
import type { ServiceClient } from "../foundation/client";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "./realmContext";
import { channelListingOf } from "./realmScope";

/** Reads what a channel lists from a host's quests: the active Realm's in the Borderlands, and an Outpost's own whole. */
export function useChannelListing(
  client: ServiceClient,
  request: typeof ListMissions.Type | null,
  outpostId: string | null,
) {
  const { activeRealmId } = useRealms();
  const query = useServiceQuery(client, request);
  const data = useMemo(
    () => (query.data === null ? null : channelListingOf(query.data, outpostId, activeRealmId)),
    [activeRealmId, outpostId, query.data],
  );
  return { ...query, data };
}
