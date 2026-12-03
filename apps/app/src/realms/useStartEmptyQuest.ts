import type { RealmId, WorkspaceId } from "@outlore/contracts";
import { useCallback } from "react";
import { newRequestId, type ServiceClient } from "../foundation/client";
import { useRealms } from "./realmContext";
import { borderlandsStartRefusalOf, creationRealmIdOf, emptyQuestRequestOf } from "./realmScope";

/** Starts an empty quest on the host; a Borderlands quest goes to the Realm given, else the active one, and is refused while that one only stands in. */
export function useStartEmptyQuest(client: ServiceClient) {
  const { activeRealmId, hasActiveRealmCard, isActiveRealmStandIn, rereadRealms } = useRealms();
  return useCallback(
    (outpostId: WorkspaceId | null, realmId?: RealmId | undefined) => {
      const refusal =
        outpostId === null && realmId === undefined ? borderlandsStartRefusalOf({ isActiveRealmStandIn }) : null;
      if (refusal !== null) {
        // The first read may have been refused, so the retry the owner is asked for has to be able to find the Realms.
        rereadRealms();
        return Promise.reject(new Error(refusal));
      }
      return client.request(
        emptyQuestRequestOf({
          outpostId,
          realmId: realmId ?? creationRealmIdOf({ activeRealmId, hasActiveRealmCard }),
          requestId: newRequestId(),
        }),
      );
    },
    [activeRealmId, client, hasActiveRealmCard, isActiveRealmStandIn, rereadRealms],
  );
}
