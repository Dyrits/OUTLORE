import type { Realm, RealmLook, RealmTheme } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { readActiveRealmsByHost, saveActiveRealmForHost } from "./activeRealms";
import { deviceAppearanceToAdopt, markDeviceThemeAdopted } from "./adoptDeviceTheme";
import {
  type CardStorage,
  deviceCardStorage,
  hostIdFromKey,
  hostKeyOf,
  pruneRealmCards,
  type RealmCard,
  readCachedRealmCards,
  saveHostRealmCards,
} from "./realmCards";
import {
  appearanceAfterFailure,
  clientForHost,
  createAppearanceTracker,
  type HostRealms,
  mergePendingRealms,
  type RealmContextValue,
  type RealmStore,
  type RealmStoreConnection,
  realmSnapshotOf,
  replaceRealm,
} from "./realmStoreTypes";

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
  let appearanceFailure: string | null = null;
  let subscribedClient: ServiceClient | null = null;
  let unsubscribeClient: (() => void) | null = null;
  let fetchGeneration = 0;
  let isStarted = false;
  const appearances = createAppearanceTracker();
  const adoptingHosts = new Set<string>();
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
    appearanceFailure = null;
    liveState = { hostKey: liveHostKey, realms: replaceRealm(liveRealms, { ...before, ...change }) };
    emit();
    void client.request({ _tag: "UpdateRealm", realmId: before.id, ...change }).then(
      (updated) => applyRealmUpdate(liveHostKey, liveHostName, updated, sequence),
      (error) => {
        const isLatest = appearances.settleFailure(liveHostKey, before.id, sequence);
        if (!isLatest) return;
        if (
          liveState !== null &&
          liveState.hostKey === liveHostKey &&
          confirmedState !== null &&
          confirmedState.hostKey === liveHostKey
        ) {
          liveState = {
            hostKey: liveHostKey,
            realms: appearanceAfterFailure(liveState.realms, confirmedState.realms, before.id, true),
          };
        }
        appearanceFailure = `${before.name} kept its appearance: ${error instanceof Error ? error.message : String(error)}`;
        emit();
      },
    );
  };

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
      switchRealm,
      updateActiveLook,
      updateActiveTheme,
    });

  let snapshot = buildSnapshot();

  const emit = () => {
    snapshot = buildSnapshot();
    for (const listener of listeners) listener();
  };

  const maybeAdoptDeviceTheme = (
    client: ServiceClient,
    hostKey: string,
    hostName: string,
    realms: ReadonlyArray<Realm>,
  ) => {
    const plan = deviceAppearanceToAdopt(hostKey, realms, storage);
    if (plan === null) return;
    if (plan.kind === "skip") {
      markDeviceThemeAdopted(hostKey, storage);
      return;
    }
    if (adoptingHosts.has(hostKey)) return;
    adoptingHosts.add(hostKey);
    void client
      .request({ _tag: "UpdateRealm", look: plan.look, realmId: plan.realmId, theme: plan.theme })
      .then(
        (updated) => {
          markDeviceThemeAdopted(hostKey, storage);
          applyRealmUpdate(hostKey, hostName, updated, null);
        },
        () => {
          // A transient refusal leaves the marker unset so the next clean load can retry once.
        },
      )
      .finally(() => {
        adoptingHosts.delete(hostKey);
      });
  };

  const syncClient = () => {
    const bound = isStarted ? clientForHost(connection.client, connection.hostId) : null;
    if (bound === subscribedClient) return;
    unsubscribeClient?.();
    unsubscribeClient = null;
    subscribedClient = bound;
    fetchGeneration += 1;
    if (bound === null) return;

    const generation = fetchGeneration;
    const hostKey = hostKeyOf(connection.hostId);
    const refresh = () => {
      void bound.request(listRealmsRequest).then(
        (nextRealms) => {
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
          maybeAdoptDeviceTheme(bound, hostKey, liveHostName, nextRealms);
        },
        () => {
          // Reachability and failure banners belong to the host connection; cached cards stay visible here.
        },
      );
    };
    unsubscribeClient = bound.subscribe(refresh, "ListRealms");
    refresh();
  };

  const syncPruning = () => {
    const known = connection.knownHostKeys;
    if (known === null) return;
    cachedCards = known.size > 0 ? pruneRealmCards(known, storage, cachedCards) : cachedCards;
  };

  const syncFailedHosts = () => {
    const liveHostKey = hostKeyOf(connection.hostId);
    if (failedHosts.has(liveHostKey) === !connection.isReachable) return;
    const next = new Set(failedHosts);
    if (connection.isReachable) next.delete(liveHostKey);
    else next.add(liveHostKey);
    failedHosts = next;
  };

  return {
    dispose: () => {
      isStarted = false;
      unsubscribeClient?.();
      unsubscribeClient = null;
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
