import { defaultRealmId, type Realm, type RealmLook, type RealmTheme } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { forgetActiveRealmsOutside, readActiveRealmsByHost, saveActiveRealmForHost } from "./activeRealms";
import { createDeviceThemeAdopter } from "./adoptDeviceTheme";
import {
  type CardStorage,
  deviceCardStorage,
  hostIdFromKey,
  hostKeyOf,
  pruneRealmCards,
  type RealmCard,
  readCachedRealmCards,
  realmKeyOf,
  saveHostRealmCards,
} from "./realmCards";
import {
  type AppearanceFailure,
  appearanceAfterFailure,
  clientForHost,
  createAppearanceTracker,
  type HostRealms,
  liveAfterFailure,
  mergePendingRealms,
  type RealmContextValue,
  type RealmStore,
  type RealmStoreConnection,
  realmSnapshotOf,
  replaceRealm,
} from "./realmStoreTypes";
import {
  connectedHostAfter,
  emptyWatchedHosts,
  isWatchedHost,
  type WatchedHostsState,
  watchedAfter,
  watchedWithin,
} from "./realmWatchState";

// Plain-TypeScript Realm store coordinating live host Realms, cached cross-host cards, D6 theme adoption, and switching (ADR 0030).

const listRealmsRequest = { _tag: "ListRealms" } as const;

export { appearanceAfterFailure, clientForHost, type RealmContextValue, type RealmStore, type RealmStoreConnection };

/** Creates a Realm store backed by `storage`, subscribing to host links once `start` is called. */
export function createRealmStore(initial: RealmStoreConnection, storage: CardStorage = deviceCardStorage): RealmStore {
  let connection = initial;
  let cachedCards = readCachedRealmCards(storage);
  let activeByHost = readActiveRealmsByHost(storage);
  let confirmedState: HostRealms | null = null;
  let liveState: HostRealms | null = null;
  let failedHosts: ReadonlySet<string> = initial.isReachable ? new Set() : new Set([hostKeyOf(initial.hostId)]);
  let appearanceFailure: AppearanceFailure | null = null;
  // What the watch links learned of the other hosts (realm-workspaces, Batch 5): counts and failures, in memory only.
  let watched: WatchedHostsState = emptyWatchedHosts;
  let knownHosts: ReadonlySet<string> = new Set();
  let subscribedClient: ServiceClient | null = null;
  let unsubscribeClient: (() => void) | null = null;
  let refreshListing: (() => void) | null = null;
  let fetchGeneration = 0;
  let isStarted = false;
  const appearances = createAppearanceTracker();
  const adopter = createDeviceThemeAdopter(storage);
  const listeners = new Set<() => void>();

  const currentLiveRealms = (): ReadonlyArray<Realm> | null => {
    const liveHostKey = hostKeyOf(connection.hostId);
    const client = clientForHost(connection.client, connection.hostId);
    return client !== null && liveState !== null && liveState.hostKey === liveHostKey ? liveState.realms : null;
  };

  const applyRealmUpdate = (hostKey: string, hostName: string, updated: Realm, sequence: number | null) => {
    const outcome = appearances.settleSuccess(hostKey, updated.id, sequence);
    if (outcome.shouldUpdateConfirmed && confirmedState !== null && confirmedState.hostKey === hostKey) {
      const nextConfirmed = replaceRealm(confirmedState.realms, updated);
      confirmedState = { hostKey, realms: nextConfirmed };
      cachedCards = saveHostRealmCards(hostKey, hostName, nextConfirmed, storage, cachedCards);
    }
    if (!outcome.shouldOverwriteLive || liveState === null || liveState.hostKey !== hostKey) return;
    liveState = { hostKey, realms: replaceRealm(liveState.realms, updated) };
    emit();
  };

  const switchRealm = (card: RealmCard) => {
    const liveHostKey = hostKeyOf(connection.hostId);
    activeByHost = saveActiveRealmForHost(card.hostId, card.id, storage, activeByHost);
    emit();
    if (card.hostId !== liveHostKey) connection.onChooseHost(hostIdFromKey(card.hostId));
  };

  const updateAppearance = (change: { readonly look?: RealmLook; readonly theme?: RealmTheme }) => {
    const client = clientForHost(connection.client, connection.hostId);
    const liveRealms = currentLiveRealms();
    if (client === null || liveRealms === null) return;
    const liveHostKey = hostKeyOf(connection.hostId);
    const liveHostName = connection.hostName;
    const before = liveRealms.find((realm) => realm.id === snapshot.activeRealmId);
    if (before === undefined) return;
    const sequence = appearances.begin(liveHostKey, before.id);
    if (before.id === defaultRealmId) adopter.settle(liveHostKey);
    appearanceFailure = null;
    liveState = { hostKey: liveHostKey, realms: replaceRealm(liveRealms, { ...before, ...change }) };
    emit();
    void client.request({ _tag: "UpdateRealm", realmId: before.id, ...change }).then(
      (updated) => applyRealmUpdate(liveHostKey, liveHostName, updated, sequence),
      (error) => {
        const isLatest = appearances.settleFailure(liveHostKey, before.id, sequence);
        if (!isLatest) return;
        liveState = liveAfterFailure(liveState, confirmedState, liveHostKey, before.id);
        appearanceFailure = {
          message: `${before.name} kept its appearance: ${error instanceof Error ? error.message : String(error)}`,
          realmKey: realmKeyOf({ hostId: liveHostKey, id: before.id }),
        };
        emit();
      },
    );
  };

  const markActiveRealm = (): (() => boolean) => {
    const { hostId } = snapshot.activeRealm;
    const marked = realmKeyOf(snapshot.activeRealm);
    const isHostChosen = () => !connection.readChosenHostId || hostKeyOf(connection.readChosenHostId()) === hostId;
    return () => realmKeyOf(snapshot.activeRealm) === marked && isHostChosen();
  };

  const rereadRealms = () => refreshListing?.();
  const updateActiveTheme = (theme: RealmTheme) => updateAppearance({ theme });
  const updateActiveLook = (look: RealmLook) => updateAppearance({ look });

  const buildSnapshot = () =>
    realmSnapshotOf({
      activeByHost,
      appearanceFailure,
      cachedCards,
      connection,
      failedHosts,
      liveRealms: currentLiveRealms(),
      markActiveRealm,
      rereadRealms,
      switchRealm,
      updateActiveLook,
      updateActiveTheme,
      watched,
    });

  let snapshot = buildSnapshot();

  const emit = () => {
    snapshot = buildSnapshot();
    for (const listener of listeners) listener();
  };

  const syncClient = () => {
    const bound = isStarted ? clientForHost(connection.client, connection.hostId) : null;
    if (bound === subscribedClient) return;
    unsubscribeClient?.();
    unsubscribeClient = null;
    refreshListing = null;
    subscribedClient = bound;
    fetchGeneration += 1;
    if (bound === null) return;

    const generation = fetchGeneration;
    const hostKey = hostKeyOf(connection.hostId);
    let latestRefresh = 0;
    const refresh = () => {
      latestRefresh += 1;
      const sequence = latestRefresh;
      void bound.request(listRealmsRequest).then(
        (nextRealms) => {
          // Answers can arrive out of order, so only the newest request's one is applied.
          if (sequence !== latestRefresh) return;
          if (generation !== fetchGeneration || hostKey !== hostKeyOf(connection.hostId)) return;
          const liveHostName = connection.hostName;
          confirmedState = { hostKey, realms: nextRealms };
          const priorLive = liveState !== null && liveState.hostKey === hostKey ? liveState.realms : null;
          liveState = {
            hostKey,
            realms: mergePendingRealms(nextRealms, priorLive, hostKey, appearances.inFlightMap()),
          };
          cachedCards = saveHostRealmCards(hostKey, liveHostName, nextRealms, storage, cachedCards);
          emit();
          adopter.adopt(bound, hostKey, nextRealms, (updated) =>
            applyRealmUpdate(hostKey, liveHostName, updated, null),
          );
        },
        () => {
          // Reachability and failure banners belong to the host connection; cached cards stay visible here.
        },
      );
    };
    unsubscribeClient = bound.subscribe(refresh, "ListRealms");
    refreshListing = refresh;
    refresh();
  };

  // A host no longer paired leaves nothing behind: its cards, the Realm remembered for it, and the state held for it,
  // from which an answer still on its way would otherwise rebuild its cards.
  const syncPruning = () => {
    const known = connection.knownHostKeys;
    if (known === null) return;
    cachedCards = pruneRealmCards(known, storage, cachedCards);
    activeByHost = forgetActiveRealmsOutside(known, storage, activeByHost);
    // Only a host seen before counts as removed: one just paired can connect before the host list names it.
    const isRemoved = (held: HostRealms | null) =>
      held !== null && knownHosts.has(held.hostKey) && !known.has(held.hostKey);
    if (isRemoved(confirmedState)) confirmedState = null;
    if (isRemoved(liveState)) liveState = null;
    watched = watchedWithin(watched, known);
    knownHosts = known;
  };

  const syncFailedHosts = () => {
    const hostKey = hostKeyOf(connection.hostId);
    ({ failedHosts, watched } = connectedHostAfter({ failedHosts, watched }, hostKey, connection.isReachable));
  };

  return {
    applyWatch: (update) => {
      if (!isWatchedHost(update.hostKey, hostKeyOf(connection.hostId), connection.knownHostKeys)) return;
      ({ cachedCards, failedHosts, watched } = watchedAfter({ cachedCards, failedHosts, watched }, update, storage));
      emit();
    },
    dispose: () => {
      isStarted = false;
      unsubscribeClient?.();
      unsubscribeClient = null;
      refreshListing = null;
      subscribedClient = null;
      fetchGeneration += 1;
      listeners.clear();
    },
    getSnapshot: () => snapshot,
    setConnection: (next) => {
      connection = next;
      syncFailedHosts();
      if (isStarted) syncPruning();
      syncClient();
      emit();
    },
    start: () => {
      if (isStarted) return;
      isStarted = true;
      syncFailedHosts();
      syncPruning();
      syncClient();
      emit();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
