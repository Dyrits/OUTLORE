import { RealmId } from "@outlore/contracts";
import { useEffect, useMemo, useState } from "react";
import { isMobileApp } from "../foundation/browser/page";
import type { ServiceClient } from "../foundation/client";
import { followedClientOf, followNeedsOwner, needsOwnerWithLive } from "./liveNeedsOwner";
import type { RealmContextValue } from "./realmStoreTypes";

/** The counts read so far, with the client they came over: another host's client never shows them. */
type LiveCounts = { readonly client: ServiceClient | null; readonly counts: ReadonlyMap<RealmId, number> };

const noCounts: LiveCounts = { client: null, counts: new Map() };

/** The store's value with the selected host's Realms added to `needsOwner`, read from their Inboxes. */
export function useLiveNeedsOwner(
  value: RealmContextValue,
  client: ServiceClient | null,
  isReachable: boolean,
): RealmContextValue {
  const hostKey = value.activeRealm.hostId;
  const followed = followedClientOf({ client, hostKey, isMobileApp, isReachable });
  const realmIds = value.realms
    .filter((card) => card.hostId === hostKey)
    .map((card) => card.id)
    .sort()
    .join("\n");
  const [live, setLive] = useState(noCounts);

  useEffect(() => {
    if (followed === null || realmIds === "") return;
    return followNeedsOwner(
      followed,
      realmIds.split("\n").map((id) => RealmId.make(id)),
      (realmId, count) =>
        setLive((previous) => {
          const counts = previous.client === followed ? previous.counts : noCounts.counts;
          if (counts.get(realmId) === (count ?? undefined)) return previous;
          const next = new Map(counts);
          if (count === null) next.delete(realmId);
          else next.set(realmId, count);
          return { client: followed, counts: next };
        }),
    );
  }, [followed, realmIds]);

  return useMemo(
    () =>
      followed === null || live.client !== followed
        ? value
        : { ...value, needsOwner: needsOwnerWithLive(value.needsOwner, hostKey, live.counts) },
    [followed, hostKey, live, value],
  );
}
