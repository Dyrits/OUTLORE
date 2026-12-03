import { useCallback } from "react";
import { useRealms } from "./realmContext";

/** Opens what a request creates, or reports its refusal, only if the Realm it was sent from is in view when the host answers, so a Realm chosen meanwhile keeps what it shows. */
export function useOpenInStartingRealm() {
  const { markActiveRealm } = useRealms();
  return useCallback(
    <Created>(
      creation: Promise<Created>,
      open: (created: Created) => void,
      /** Reports a refusal; while it is not given, the returned promise rejects with it, whatever Realm is in view. */
      refuse?: (reason: unknown) => void,
    ): Promise<void> => {
      const isStartingRealmInView = markActiveRealm();
      return creation
        .then((created) => {
          if (isStartingRealmInView()) open(created);
        })
        .catch((reason: unknown) => {
          if (refuse === undefined) throw reason;
          if (isStartingRealmInView()) refuse(reason);
        });
    },
    [markActiveRealm],
  );
}
