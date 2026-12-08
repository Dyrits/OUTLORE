import type { RealmId } from "@outlore/contracts";
import type { HostWatchReport } from "./hostWatcher";
import { type CardStorage, type RealmCard, realmKeyOf, saveHostRealmCards } from "./realmCards";

// What the Realm store keeps of the hosts it watches (realm-workspaces, Batch 5, ADR 0034): their cards, saved as the
// selected host's are, and their needs-you counts and failures, kept in memory only.

/** What a watch link learned of one host, with the name its cards carry when it answered. */
export type RealmWatchUpdate =
  | (Extract<HostWatchReport, { readonly isReachable: true }> & { readonly hostName: string })
  | Extract<HostWatchReport, { readonly isReachable: false }>;

/** The watched hosts' counts by host and Realm, and why each unreachable one is not reached. */
export type WatchedHostsState = {
  readonly counts: ReadonlyMap<string, ReadonlyMap<RealmId, number>>;
  readonly failures: ReadonlyMap<string, string>;
};

/** Nothing watched yet. */
export const emptyWatchedHosts: WatchedHostsState = { counts: new Map(), failures: new Map() };

/** The failed hosts with `hostKey` added when it is unreachable and taken out when it is reached. */
export const failedHostsWith = (
  failedHosts: ReadonlySet<string>,
  hostKey: string,
  isReachable: boolean,
): ReadonlySet<string> => {
  if (failedHosts.has(hostKey) === !isReachable) return failedHosts;
  const next = new Set(failedHosts);
  if (isReachable) next.delete(hostKey);
  else next.add(hostKey);
  return next;
};

/** The state after one watch update: a host that answered has its cards saved and its counts replaced; one that did not loses its counts. */
export const watchedAfter = (
  state: {
    readonly cachedCards: ReadonlyArray<RealmCard>;
    readonly failedHosts: ReadonlySet<string>;
    readonly watched: WatchedHostsState;
  },
  update: RealmWatchUpdate,
  storage: CardStorage,
) => {
  const counts = new Map(state.watched.counts);
  const failures = new Map(state.watched.failures);
  let cachedCards = state.cachedCards;
  if (update.isReachable) {
    counts.set(update.hostKey, new Map(update.realms.map((realm) => [realm.id, realm.needsOwner])));
    failures.delete(update.hostKey);
    cachedCards = saveHostRealmCards(update.hostKey, update.hostName, update.realms, storage, cachedCards);
  } else {
    // What an unreachable host needed is no longer known: its dot goes with its link.
    counts.delete(update.hostKey);
    failures.set(update.hostKey, update.failure);
  }
  return {
    cachedCards,
    failedHosts: failedHostsWith(state.failedHosts, update.hostKey, update.isReachable),
    watched: { counts, failures },
  };
};

/**
 * The state with `hostKey` as the selected host: its own link tells whether it is reached, and what a watch link last
 * said of it is dropped, so that leaving it again shows no count or reason from before the visit.
 */
export const connectedHostAfter = (
  state: { readonly failedHosts: ReadonlySet<string>; readonly watched: WatchedHostsState },
  hostKey: string,
  isReachable: boolean,
) => {
  const counts = new Map(state.watched.counts);
  const failures = new Map(state.watched.failures);
  counts.delete(hostKey);
  failures.delete(hostKey);
  return {
    failedHosts: failedHostsWith(state.failedHosts, hostKey, isReachable),
    watched: { counts, failures },
  };
};

/** Each Realm's needs-you count by its card key (`hostId/realmId`), from the counts of each host by Realm. */
export const needsOwnerOf = (counts: ReadonlyMap<string, ReadonlyMap<RealmId, number>>): ReadonlyMap<string, number> =>
  new Map(
    [...counts].flatMap(([hostId, realms]) =>
      [...realms].map(([id, count]): [string, number] => [realmKeyOf({ hostId, id }), count]),
    ),
  );

/** Whether a Realm needs the owner, which its Crest marks with a dot: anything counted for it in `needsOwner`. */
export const hasAttentionOf = (
  needsOwner: ReadonlyMap<string, number>,
  card: Pick<RealmCard, "hostId" | "id">,
): boolean => (needsOwner.get(realmKeyOf(card)) ?? 0) > 0;

/** The watched state of the hosts still paired only, so a host removed leaves no count or failure behind. */
export const watchedWithin = (watched: WatchedHostsState, known: ReadonlySet<string>): WatchedHostsState => ({
  counts: new Map([...watched.counts].filter(([hostKey]) => known.has(hostKey))),
  failures: new Map([...watched.failures].filter(([hostKey]) => known.has(hostKey))),
});

/**
 * Whether a watch update concerns a host the store shows from a watch link: not the selected host, whose own link
 * tells its Realms, and not a host no longer paired.
 */
export const isWatchedHost = (hostKey: string, liveHostKey: string, known: ReadonlySet<string> | null): boolean =>
  hostKey !== liveHostKey && (known === null || known.has(hostKey));
