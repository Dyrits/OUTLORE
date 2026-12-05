import { useMemo } from "react";
import type { ServiceClient } from "../foundation/client";
import { allMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { homeChannelOf, readLastOutpost } from "./lastOutpost";

/**
 * The channel the wide window's Home stands on (realm-workspaces, task 09): the last Outpost the columns showed on
 * this device, while the listing still knows it, else the Borderlands. Nothing is read while the window is narrow.
 */
export function useHomeChannel(client: ServiceClient, isEnabled: boolean): { id: string | null; name: string } {
  const { activeRealm } = useRealms();
  const { hostId: hostKey, id: realmId } = activeRealm;
  const { data } = useServiceQuery(client, isEnabled ? allMissions : null);
  const outposts = data?.workspaces ?? null;
  return useMemo(
    () => homeChannelOf(readLastOutpost({ hostKey, realmId: `${realmId}` }), outposts),
    [hostKey, outposts, realmId],
  );
}
