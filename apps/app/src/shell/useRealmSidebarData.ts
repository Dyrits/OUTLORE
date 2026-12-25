import type { WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmListing, useRealms } from "../realms";
import { pinOutpostRequestOf } from "./realmSidebar";

/** What the wide window's Realm sidebar holds and asks, held until `isActive` puts it on show. */
export function useRealmSidebarData(client: ServiceClient, isActive: boolean) {
  const { activeRealm, activeRealmId, isUnreachable, realms, switchRealm } = useRealms();
  const { data } = useRealmListing(client, isActive ? listedMissions : null);
  const { data: inbox } = useServiceQuery(client, isActive ? { _tag: "ReadInbox", realmId: activeRealmId } : null);
  // A refusal of a start, pin, or reorder shows above the bottom bar, where the owner's eye is.
  const [failure, setFailure] = useState<string | null>(null);
  const tryRequest = (request: Promise<unknown>) => {
    setFailure(null);
    request.catch((reason) => setFailure(messageOf(reason)));
  };
  return {
    activeRealm,
    failure,
    inboxCount: inbox?.rows.length ?? 0,
    isUnreachable,
    missions: data?.missions ?? [],
    outposts: data?.workspaces ?? [],
    /** Pins or unpins an Outpost on the host, holding a refusal for the sidebar to show. */
    pinOutpost: (outpostId: WorkspaceId, isPinned: boolean) =>
      tryRequest(client.request(pinOutpostRequestOf(outpostId, isPinned))),
    realms,
    /** Reorders Outposts on the host, holding a refusal for the sidebar to show. */
    reorderOutposts: (workspaceIds: ReadonlyArray<WorkspaceId>) =>
      tryRequest(client.request({ _tag: "ReorderOutposts", workspaceIds: [...workspaceIds] })),
    switchRealm,
    tryRequest,
  };
}
