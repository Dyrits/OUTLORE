import type { Realm, RealmId, RealmLook, RealmTheme } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { defaultRealmCard, hostKeyOf, mergeRealmCards, type RealmCard, realmKeyOf } from "./realmCards";
import { needsOwnerOf, type RealmWatchUpdate, type WatchedHostsState } from "./realmWatchState";

// Types and pure helpers for the Realm store (ADR 0030).

/** Active Realm state, merged host cards, and actions exposed by RealmProvider. */
export type RealmContextValue = {
  readonly activeRealm: RealmCard;
  readonly activeRealmId: RealmId;
  /** Why the last theme or Look change did not reach the host, or null; the change is then undone on this device. */
  readonly appearanceFailure: string | null;
  /** Whether a live or cached Realm card exists for the active host; false lets ThemeProvider keep its device fallback. */
  readonly hasActiveRealmCard: boolean;
  /** Why each watched host that is not reached is not, by its host key; its Crests are dimmed (realm-workspaces, Batch 5). */
  readonly hostFailures: ReadonlyMap<string, string>;
  /** Whether the connected host has listed the active Realm; until then it may stand in for the one remembered. */
  readonly isActiveRealmListed: boolean;
  /** Whether the Realm in view stands in for a remembered one this device holds no card of, until the host lists its Realms. */
  readonly isActiveRealmStandIn: boolean;
  readonly isUnreachable: boolean;
  /** Notes the Realm in view and returns a check of whether it is in view, on the chosen host, when asked later. */
  readonly markActiveRealm: () => () => boolean;
  /**
   * How many items need the owner in each Realm, by its card key: the watched hosts' from the store, and the selected
   * host's added by RealmProvider. Kept in memory only.
   */
  readonly needsOwner: ReadonlyMap<string, number>;
  readonly realms: ReadonlyArray<RealmCard>;
  /** Asks the connected host for its Realms again, for a read it refused, which nothing else repeats. */
  readonly rereadRealms: () => void;
  readonly switchRealm: (card: RealmCard) => void;
  readonly updateActiveLook: (look: RealmLook) => void;
  readonly updateActiveTheme: (theme: RealmTheme) => void;
};

/** Host connection facts fed into a RealmStore. */
export type RealmStoreConnection = {
  readonly client: ServiceClient | null;
  readonly hostId: string | null;
  readonly hostName: string;
  readonly isReachable: boolean;
  readonly knownHostKeys: ReadonlySet<string> | null;
  readonly onChooseHost: (hostId: string | null) => void;
  /** Reads the host the owner has chosen, which the facts above follow only once the window has rendered the choice. */
  readonly readChosenHostId?: (() => string | null) | null;
};

/** One host's current Realm list paired with its host key. */
export type HostRealms = { readonly hostKey: string; readonly realms: ReadonlyArray<Realm> };

/** Subscribable Realm store owned by RealmProvider and driven directly in tests. */
export interface RealmStore {
  /** Shows what a watch link learned of another host: its cards and counts, or that it is not reached and why. */
  readonly applyWatch: (update: RealmWatchUpdate) => void;
  readonly dispose: () => void;
  readonly getSnapshot: () => RealmContextValue;
  readonly setConnection: (next: RealmStoreConnection) => void;
  readonly start: () => void;
  readonly subscribe: (listener: () => void) => () => void;
}

/** Why an appearance change did not reach the host, and the Realm it concerns by its card key. */
export type AppearanceFailure = { readonly message: string; readonly realmKey: string };

/** Monotonic per-Realm sequence tracker reconciling overlapping optimistic appearance updates. */
export interface AppearanceTracker {
  readonly begin: (hostKey: string, realmId: RealmId) => number;
  readonly hasInFlight: (hostKey: string, realmId: RealmId) => boolean;
  readonly inFlightMap: () => ReadonlyMap<string, number>;
  readonly settleFailure: (hostKey: string, realmId: RealmId, sequence: number) => boolean;
  readonly settleSuccess: (
    hostKey: string,
    realmId: RealmId,
    sequence: number | null,
  ) => { readonly shouldOverwriteLive: boolean; readonly shouldUpdateConfirmed: boolean };
}

/** Creates a monotonic sequence tracker per `(hostKey, realmId)` for optimistic appearance requests. */
export function createAppearanceTracker(): AppearanceTracker {
  let nextSequence = 0;
  const latest = new Map<string, number>();
  const confirmed = new Map<string, number>();
  const inFlight = new Map<string, number>();
  const keyOf = (hostKey: string, realmId: RealmId) => realmKeyOf({ hostId: hostKey, id: realmId });

  return {
    begin: (hostKey, realmId) => {
      const key = keyOf(hostKey, realmId);
      nextSequence += 1;
      latest.set(key, nextSequence);
      inFlight.set(key, nextSequence);
      return nextSequence;
    },
    hasInFlight: (hostKey, realmId) => inFlight.has(keyOf(hostKey, realmId)),
    inFlightMap: () => inFlight,
    settleFailure: (hostKey, realmId, sequence) => {
      const key = keyOf(hostKey, realmId);
      if (inFlight.get(key) === sequence) inFlight.delete(key);
      return latest.get(key) === sequence;
    },
    settleSuccess: (hostKey, realmId, sequence) => {
      const key = keyOf(hostKey, realmId);
      if (sequence === null) return { shouldOverwriteLive: !inFlight.has(key), shouldUpdateConfirmed: true };
      if (inFlight.get(key) === sequence) inFlight.delete(key);
      const shouldUpdateConfirmed = sequence >= (confirmed.get(key) ?? 0);
      if (shouldUpdateConfirmed) confirmed.set(key, sequence);
      // With no newer request pending, as when the newer one failed first, what the host just confirmed is shown.
      const shouldOverwriteLive = latest.get(key) === sequence || (!inFlight.has(key) && shouldUpdateConfirmed);
      return { shouldOverwriteLive, shouldUpdateConfirmed };
    },
  };
}

/** The client when it is connected to the chosen host, else null: a client still bound to the previous host lists its Realms. */
export const clientForHost = (client: ServiceClient | null, hostId: string | null): ServiceClient | null =>
  client !== null && client.hostId === hostId ? client : null;

/** Replaces one Realm in a list by identifier, leaving every other Realm unchanged. */
export const replaceRealm = (realms: ReadonlyArray<Realm>, updated: Realm): ReadonlyArray<Realm> =>
  realms.map((realm) => (realm.id === updated.id ? updated : realm));

/** Keeps in-flight optimistic appearance fields on top of a refreshed host Realm list. */
export const mergePendingRealms = (
  nextRealms: ReadonlyArray<Realm>,
  liveRealms: ReadonlyArray<Realm> | null,
  hostKey: string,
  inFlight: ReadonlyMap<string, number>,
): ReadonlyArray<Realm> => {
  if (liveRealms === null || inFlight.size === 0) return nextRealms;
  return nextRealms.map((realm) => {
    if (!inFlight.has(realmKeyOf({ hostId: hostKey, id: realm.id }))) return realm;
    const pending = liveRealms.find((candidate) => candidate.id === realm.id);
    return pending === undefined ? realm : { ...realm, look: pending.look, theme: pending.theme };
  });
};

/** The Realms after a failed appearance update: restored from `confirmed` when `isLatest`, else kept as they are. */
export const appearanceAfterFailure = (
  liveRealms: ReadonlyArray<Realm>,
  confirmedRealms: ReadonlyArray<Realm>,
  realmId: RealmId,
  isLatest: boolean,
): ReadonlyArray<Realm> => {
  if (!isLatest) return liveRealms;
  const confirmed = confirmedRealms.find((realm) => realm.id === realmId);
  return confirmed === undefined ? liveRealms : replaceRealm(liveRealms, confirmed);
};

/** The live Realms of `hostKey` after its latest appearance update failed: the Realm restored from what the host confirmed. */
export const liveAfterFailure = (
  liveState: HostRealms | null,
  confirmedState: HostRealms | null,
  hostKey: string,
  realmId: RealmId,
): HostRealms | null => {
  if (liveState?.hostKey !== hostKey || confirmedState?.hostKey !== hostKey) return liveState;
  return { hostKey, realms: appearanceAfterFailure(liveState.realms, confirmedState.realms, realmId, true) };
};

/** Computes the immutable RealmContextValue snapshot for the store's current connection, cards, and active selections. */
export function realmSnapshotOf(input: {
  readonly activeByHost: Readonly<Record<string, RealmId>>;
  readonly appearanceFailure: AppearanceFailure | null;
  readonly cachedCards: ReadonlyArray<RealmCard>;
  readonly connection: RealmStoreConnection;
  readonly failedHosts: ReadonlySet<string>;
  readonly liveRealms: ReadonlyArray<Realm> | null;
  readonly markActiveRealm: () => () => boolean;
  readonly rereadRealms: () => void;
  readonly switchRealm: (card: RealmCard) => void;
  readonly updateActiveLook: (look: RealmLook) => void;
  readonly updateActiveTheme: (theme: RealmTheme) => void;
  readonly watched: WatchedHostsState;
}): RealmContextValue {
  const { connection } = input;
  const liveHostKey = hostKeyOf(connection.hostId);
  const realms = mergeRealmCards(
    liveHostKey,
    connection.hostName,
    input.liveRealms,
    connection.isReachable,
    input.cachedCards,
    input.failedHosts,
  );
  const hostCards = realms.filter((card) => card.hostId === liveHostKey);
  const rememberedId = Object.hasOwn(input.activeByHost, liveHostKey) ? input.activeByHost[liveHostKey] : null;
  const rememberedCard = rememberedId === null ? null : (hostCards.find((card) => card.id === rememberedId) ?? null);
  const matchedCard = rememberedCard ?? hostCards[0] ?? null;
  const activeRealm = matchedCard ?? {
    ...defaultRealmCard,
    hostId: liveHostKey,
    hostName: connection.hostName,
    isReachable: connection.isReachable,
  };
  return {
    activeRealm,
    activeRealmId: activeRealm.id,
    appearanceFailure:
      input.appearanceFailure?.realmKey === realmKeyOf(activeRealm) ? input.appearanceFailure.message : null,
    hasActiveRealmCard: matchedCard !== null,
    hostFailures: input.watched.failures,
    isActiveRealmListed: input.liveRealms?.some((realm) => realm.id === activeRealm.id) ?? false,
    isActiveRealmStandIn: rememberedId !== null && rememberedCard === null && input.liveRealms === null,
    isUnreachable: !connection.isReachable || !activeRealm.isReachable,
    markActiveRealm: input.markActiveRealm,
    needsOwner: needsOwnerOf(input.watched.counts),
    realms,
    rereadRealms: input.rereadRealms,
    switchRealm: input.switchRealm,
    updateActiveLook: input.updateActiveLook,
    updateActiveTheme: input.updateActiveTheme,
  };
}
