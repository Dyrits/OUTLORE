import { useState } from "react";
import { realmKeyOf } from "./realmCards";
import { useRealms } from "./realmContext";

/** Holds what the owner selected in a Realm: it reads as null while any other Realm, on this host or another, is in view. */
export function useRealmSelection<Value>() {
  const { activeRealm } = useRealms();
  const realmKey = realmKeyOf(activeRealm);
  const [selection, setSelection] = useState<{ readonly realmKey: string; readonly value: Value } | null>(null);
  const select = (value: Value | null) => setSelection(value === null ? null : { realmKey, value });
  return [selection?.realmKey === realmKey ? selection.value : null, select] as const;
}
