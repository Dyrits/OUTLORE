import type { RealmId, WorkspaceId } from "@outlore/contracts";
import { useCallback } from "react";
import { newRequestId } from "../foundation/client";
import { useRealms } from "./realmContext";
import { creationRealmIdOf, emptyQuestRequestOf } from "./realmScope";

/** Builds the request that starts an empty quest; a Borderlands quest goes to the Realm given, else the active one. */
export function useEmptyQuestRequest() {
  const { activeRealmId, hasActiveRealmCard } = useRealms();
  return useCallback(
    (outpostId: WorkspaceId | null, realmId?: RealmId | undefined) =>
      emptyQuestRequestOf({
        outpostId,
        realmId: realmId ?? creationRealmIdOf({ activeRealmId, hasActiveRealmCard }),
        requestId: newRequestId(),
      }),
    [activeRealmId, hasActiveRealmCard],
  );
}
