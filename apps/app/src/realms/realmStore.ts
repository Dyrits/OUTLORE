import type { Realm, RealmLook, RealmTheme } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { readActiveRealmsByHost, saveActiveRealmForHost } from "./activeRealms";
import { deviceAppearanceToAdopt, markDeviceThemeAdopted } from "./adoptDeviceTheme";
import {
  type CardStorage,
  defaultRealmCard,
  deviceCardStorage,
  hostIdFromKey,
  hostKeyOf,
  mergeRealmCards,
  pruneRealmCards,
  type RealmCard,
  readCachedRealmCards,
  saveHostRealmCards,
} from "./realmCards";
import {
  appearanceAfterFailure,
  clientForHost,
  type RealmContextValue,
  type RealmStore,
  type RealmStoreConnection,
} from "./realmStoreTypes";

// Plain-TypeScript Realm store coordinating live host Realms, cached cross-host cards, D6 theme adoption, and switching (ADR 0030).

const listRealmsRequest = { _tag: "ListRealms" } as const;

export { appearanceAfterFailure, clientForHost, type RealmContextValue, type RealmStore, type RealmStoreConnection };

/** Creates a Realm store backed by `storage`, subscribing to host links once `start` is called. */
export function createRealmStore(initial: RealmStoreConnection, storage: CardStorage = deviceCardStorage): RealmStore {
  let connection = initial;
  let cachedCards = readCachedRealmCards(storage);
  let activeByHost = readActiveRealmsByHost(storage);
  let liveState: { readonly hostKey: string; readonly realms: ReadonlyArray<Realm> } | null = null;
  let failedHosts: ReadonlySet<string> = initial.isReachable ? new Set() : new Set([hostKeyOf(initial.hostId)]);
  let appearanceFailure: string | null = null;
  let subscribedClient: ServiceClient | null = null;
  let unsubscribeClient: (() => void) | null = null;
  let fetchGeneration = 0;
  let isStarted = false;
  const adoptingHosts = new Set<string>();
  const listeners = new Set<() => void>();

  const currentLiveRealms = (): ReadonlyArray<Realm> | null => {
    const liveHostKey = hostKeyOf(connection.hostId);
    const client = clientForHost(connection.client, connection.hostId);
    return client !== null && liveState !== null && liveState.hostKey === liveHostKey ? liveState.realms : null;
  };

  const applyRealmUpdate = (hostKey: string, hostName: string, updated: Realm) => {
    if (liveState === null || liveState.hostKey !== hostKey) return;
    const nextRealms = liveState.realms.map((realm) => (realm.id === updated.id ? updated : realm));
    liveState = { hostKey, realms: nextRealms };
    cachedCards = saveHostRealmCards(hostKey, hostName, nextRealms, storage);
    emit();
  };

  const switchRealm = (card: RealmCard) => {
    const liveHostKey = hostKeyOf(connection.hostId);
    activeByHost = saveActiveRealmForHost(card.hostId, card.id, storage);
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
    const attempted: Realm = { ...before, ...change };
    appearanceFailure = null;
    liveState = {
      hostKey: liveHostKey,
      realms: liveRealms.map((realm) => (realm.id === before.id ? attempted : realm)),
    };
    emit();
    void client.request({ _tag: "UpdateRealm", realmId: before.id, ...change }).then(
      (updated) => applyRealmUpdate(liveHostKey, liveHostName, updated),
      (error) => {
        if (liveState !== null && liveState.hostKey === liveHostKey) {
          liveState = { hostKey: liveHostKey, realms: appearanceAfterFailure(liveState.realms, before, attempted) };
        }
        appearanceFailure = `${before.name} kept its appearance: ${error instanceof Error ? error.message : String(error)}`;
        emit();
      },
    );
  };

  const updateActiveTheme = (theme: RealmTheme) => updateAppearance({ theme });
  const updateActiveLook = (look: RealmLook) => updateAppearance({ look });

  const buildSnapshot = (): RealmContextValue => {
    const liveHostKey = hostKeyOf(connection.hostId);
    const liveRealms = currentLiveRealms();
    const realms = mergeRealmCards(
      liveHostKey,
      connection.hostName,
      liveRealms,
      connection.isReachable,
      cachedCards,
      failedHosts,
    );
    const hostCards = realms.filter((card) => card.hostId === liveHostKey);
    const rememberedId = Object.hasOwn(activeByHost, liveHostKey) ? activeByHost[liveHostKey] : null;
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
      appearanceFailure,
      hasActiveRealmCard: matchedCard !== null,
      isUnreachable: !connection.isReachable || !activeRealm.isReachable,
      realms,
      switchRealm,
      updateActiveLook,
      updateActiveTheme,
    };
  };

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
          applyRealmUpdate(hostKey, hostName, updated);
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
          liveState = { hostKey, realms: nextRealms };
          cachedCards = saveHostRealmCards(hostKey, liveHostName, nextRealms, storage);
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
    cachedCards = known.size > 0 ? pruneRealmCards(known, storage) : readCachedRealmCards(storage);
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
