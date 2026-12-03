import type { MissionId, RealmId } from "@outlore/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Location } from "./location";

/** A quest chosen in another Realm of the host, held until that Realm is the one on show. */
export type PendingRealmQuest = { readonly missionId: MissionId; readonly realmId: RealmId };

/**
 * What a commit does with the pending quest: open it, keep waiting, or give it up because the switch went elsewhere.
 * The commit that switches Realm never opens it: React runs child effects before parent effects, so an open sent then
 * would be overwritten by the restore of the Realm's location, and the quest opens in the commit after.
 */
export const pendingQuestStepOf = (
  pendingRealmId: RealmId,
  activeRealmId: RealmId,
  isSwitchCommit: boolean,
): "drop" | "open" | "wait" => {
  if (pendingRealmId !== activeRealmId) return isSwitchCommit ? "drop" : "wait";
  return isSwitchCommit ? "wait" : "open";
};

/** Holds a quest chosen in another Realm of the host until the switch has settled, then opens it with `open`. */
export function usePendingRealmQuest(activeRealmId: RealmId, location: Location, open: (missionId: MissionId) => void) {
  const [pending, setPending] = useState<PendingRealmQuest | null>(null);
  const lastRealmRef = useRef(activeRealmId);
  const openRef = useRef(open);
  openRef.current = open;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the location the Realm switch restores is what the quest opens over, so the effect follows it.
  useEffect(() => {
    const isSwitchCommit = lastRealmRef.current !== activeRealmId;
    lastRealmRef.current = activeRealmId;
    if (pending === null) return;
    const step = pendingQuestStepOf(pending.realmId, activeRealmId, isSwitchCommit);
    if (step === "wait") return;
    setPending(null);
    if (step === "open") openRef.current(pending.missionId);
  }, [activeRealmId, location, pending]);
  return useCallback((missionId: MissionId, realmId: RealmId) => setPending({ missionId, realmId }), []);
}
