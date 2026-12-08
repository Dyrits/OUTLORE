import type { InboxView, RealmId } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { hostKeyOf, realmKeyOf } from "./realmCards";

// How much each Realm of the connected host needs the owner, for the dots on its Crests (realm-workspaces, Batch 5):
// its Inbox rows other than Unread, the count a watch link tells of another host.

/** How many rows of an Inbox need the owner: all but the unread messages (CHG-0954). */
export const needsOwnerCountOf = (inbox: InboxView): number => inbox.rows.filter((row) => row.kind !== "Unread").length;

/**
 * The client whose Inboxes feed the dots: the selected host's, while its link works. The phone app shows no dot, as its
 * design is unchanged and dots are the desktop and web apps' (CHG-0948), so it reads nothing for them.
 */
export const followedClientOf = (input: {
  readonly client: ServiceClient | null;
  readonly hostKey: string;
  readonly isMobileApp: boolean;
  readonly isReachable: boolean;
}): ServiceClient | null => {
  const { client } = input;
  if (input.isMobileApp || !input.isReachable || client === null) return null;
  return hostKeyOf(client.hostId) === input.hostKey ? client : null;
};

/**
 * Reads each Realm's Inbox over `client` now and after each change that may alter it, telling `onCount` how many rows
 * need the owner, until the returned function is called. One read of a Realm is in flight at a time, so a burst of
 * changes asks once more, not once each (the shared relay's allowance, ADR 0016).
 */
export function followNeedsOwner(
  client: ServiceClient,
  realmIds: ReadonlyArray<RealmId>,
  onCount: (realmId: RealmId, count: number) => void,
): () => void {
  const reading = new Set<RealmId>();
  const stale = new Set<RealmId>();
  let isStopped = false;
  const read = (realmId: RealmId) => {
    if (reading.has(realmId)) {
      stale.add(realmId);
      return;
    }
    reading.add(realmId);
    void client
      .request({ _tag: "ReadInbox", realmId })
      .then(
        (inbox) => {
          if (!isStopped) onCount(realmId, needsOwnerCountOf(inbox));
        },
        () => {
          // A dropped link is the host connection's to report; the next change or reconnect reads again.
        },
      )
      .finally(() => {
        reading.delete(realmId);
        if (stale.delete(realmId) && !isStopped) read(realmId);
      });
  };
  const readAll = () => {
    for (const realmId of realmIds) read(realmId);
  };
  const unsubscribe = client.subscribe(readAll, "ReadInbox");
  readAll();
  return () => {
    isStopped = true;
    unsubscribe();
  };
}

/** The watched hosts' counts with the connected host's added, all by card key (`hostId/realmId`). */
export const needsOwnerWithLive = (
  watched: ReadonlyMap<string, number>,
  hostKey: string,
  live: ReadonlyMap<RealmId, number>,
): ReadonlyMap<string, number> =>
  new Map([
    ...watched,
    ...[...live].map(([id, count]): [string, number] => [realmKeyOf({ hostId: hostKey, id }), count]),
  ]);
