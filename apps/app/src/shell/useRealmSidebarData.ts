import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmListing, useRealms } from "../realms";
import { unreadCountOf } from "./chronicleFeed";
import { emptyActivity, pinOutpostRequestOf } from "./realmSidebar";

/** What one Realm's sidebar holds and asks, shared by the desktop sidebar and the phone's side menu, held until `isActive` puts it on show. */
export function useRealmSidebarData(client: ServiceClient, isActive: boolean) {
  const { activeRealm, activeRealmId, isUnreachable, realms, switchRealm } = useRealms();
  const { data } = useRealmListing(client, isActive ? listedMissions : null);
  const { data: activityAnswer } = useServiceQuery(
    client,
    isActive ? { _tag: "ReadRealmActivity", realmId: activeRealmId } : null,
  );
  const { data: chronicle } = useServiceQuery(
    client,
    isActive ? { _tag: "ReadChronicle", realmId: activeRealmId } : null,
  );
  // A refusal of a start or a pin shows above the Crests, where the owner's eye is.
  const [failure, setFailure] = useState<string | null>(null);
  const tryRequest = (request: Promise<unknown>) => {
    setFailure(null);
    request.catch((reason) => setFailure(messageOf(reason)));
  };
  return {
    activeRealm,
    activity: activityAnswer ?? emptyActivity,
    chronicleAttentionCount: unreadCountOf(chronicle ?? []),
    failure,
    isUnreachable,
    missions: data?.missions ?? [],
    outposts: data?.workspaces ?? [],
    /** Pins or unpins an Outpost on the host, holding a refusal for the sidebar to show. */
    pinOutpost: (outpostId: WorkspaceId, isPinned: boolean) =>
      tryRequest(client.request(pinOutpostRequestOf(outpostId, isPinned))),
    realms,
    switchRealm,
    tryRequest,
    /** Unpins a quest from the Pinned section, holding a refusal for the sidebar to show. */
    unpinQuest: (missionId: MissionId) => tryRequest(client.request({ _tag: "PinQuest", isPinned: false, missionId })),
  };
}
