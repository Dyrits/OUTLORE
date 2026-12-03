import type { Realm } from "@outlore/contracts";
import { useEffect, useRef, useState } from "react";
import { messageOf, type ServiceClient } from "../foundation/client";

type Presets = Realm["presets"];

/**
 * Saves a Realm's presets, and keeps the latest sent as the base of the next edit: each edit sends the whole presets,
 * so two edits made before the host's answer reaches the screen would otherwise start from the same stale ones and undo each other.
 */
export function useRealmPresetSave(client: ServiceClient, realm: Realm) {
  const [error, setError] = useState<string | null>(null);
  // The latest presets sent, held until the screen shows the host's (a new `realm.presets`) or a send fails.
  const sent = useRef<{ readonly presets: Presets } | null>(null);
  const inFlight = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the host's presets reaching the screen is what ends the hold.
  useEffect(() => {
    if (inFlight.current === 0) sent.current = null;
  }, [realm.presets]);
  const save = (presets: NonNullable<Presets>) => {
    setError(null);
    sent.current = { presets };
    inFlight.current += 1;
    client
      .request({ _tag: "UpdateRealm", presets, realmId: realm.id })
      .catch((reason) => {
        sent.current = null;
        setError(messageOf(reason));
      })
      .finally(() => {
        inFlight.current -= 1;
      });
  };
  return { error, presets: () => (sent.current === null ? realm.presets : sent.current.presets), save };
}
