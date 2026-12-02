import { useCallback } from "react";
import { useRealms } from "./realmContext";

/** Opens what a request creates only if the Realm it was sent from is in view when the host answers, so a Realm chosen meanwhile keeps what it shows. */
export function useOpenInStartingRealm() {
  const { markActiveRealm } = useRealms();
  return useCallback(
    <Created>(creation: Promise<Created>, open: (created: Created) => void): Promise<void> => {
      const isStartingRealmInView = markActiveRealm();
      return creation.then((created) => {
        if (isStartingRealmInView()) open(created);
      });
    },
    [markActiveRealm],
  );
}
