import { defaultRealmId, type Realm, type RealmId, type RealmLook, type RealmTheme } from "@outlore/contracts";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ServiceClient } from "../foundation/client";
import { useServiceQuery } from "../foundation/useServiceQuery";
import {
  type CardStorage,
  defaultRealmCard,
  deviceCardStorage,
  hostIdFromKey,
  hostKeyOf,
  mergeRealmCards,
  type RealmCard,
  readActiveRealmsByHost,
  readCachedRealmCards,
  saveActiveRealmForHost,
  saveHostRealmCards,
} from "./realmCards";

// Active Realm state and cross-host Realm switching context (realm-workspaces, ADR 0030).

const listRealmsRequest = { _tag: "ListRealms" } as const;

/** Active Realm state, merged host cards, and actions exposed by RealmProvider. */
export type RealmContextValue = {
  readonly activeRealm: RealmCard;
  /** Why the last theme or Look change did not reach the host, or null; the change is then undone on this device. */
  readonly appearanceFailure: string | null;
  readonly activeRealmId: RealmId;
  readonly isUnreachable: boolean;
  readonly realms: ReadonlyArray<RealmCard>;
  readonly switchRealm: (card: RealmCard) => void;
  readonly updateActiveLook: (look: RealmLook) => void;
  readonly updateActiveTheme: (theme: RealmTheme) => void;
};

const defaultRealmContextValue: RealmContextValue = {
  activeRealm: defaultRealmCard,
  activeRealmId: defaultRealmId,
  appearanceFailure: null,
  isUnreachable: false,
  realms: [defaultRealmCard],
  switchRealm: () => {},
  updateActiveLook: () => {},
  updateActiveTheme: () => {},
};

const RealmContext = createContext<RealmContextValue>(defaultRealmContextValue);

/** The client when it is connected to the chosen host, else null: a client still bound to the previous host lists its Realms. */
export const clientForHost = (client: ServiceClient | null, hostId: string | null): ServiceClient | null =>
  client !== null && client.hostId === hostId ? client : null;

const appearanceKeyOf = (realm: Realm) => JSON.stringify([realm.theme, realm.look]);

/** The Realms after the host refused `attempted`: back to `before`, unless a newer change has replaced it meanwhile. */
export const appearanceAfterFailure = (
  realms: ReadonlyArray<Realm>,
  before: Realm,
  attempted: Realm,
): ReadonlyArray<Realm> =>
  realms.map((realm) =>
    realm.id === attempted.id && appearanceKeyOf(realm) === appearanceKeyOf(attempted) ? before : realm,
  );

type LiveRealmsSubscriptionProps = {
  readonly client: ServiceClient;
  readonly onRealms: (realms: ReadonlyArray<Realm> | null) => void;
};

function LiveRealmsSubscription({ client, onRealms }: LiveRealmsSubscriptionProps) {
  const { data } = useServiceQuery(client, listRealmsRequest);
  useEffect(() => {
    onRealms(data);
  }, [data, onRealms]);
  return null;
}

/** Props for RealmProvider connecting live host Realms with cached cards from other hosts. */
export type RealmProviderProps = {
  readonly children?: ReactNode;
  readonly client: ServiceClient | null;
  readonly hostId: string | null;
  readonly hostName: string;
  readonly isReachable: boolean;
  readonly onChooseHost: (hostId: string | null) => void;
  readonly storage?: CardStorage;
};

/** Provides the active Realm, merged Realm cards across known hosts, and in-place or cross-host switching. */
export function RealmProvider({
  children,
  client: anyClient,
  hostId,
  hostName,
  isReachable,
  onChooseHost,
  storage,
}: RealmProviderProps) {
  const resolvedStorage = storage ?? deviceCardStorage;
  const liveHostKey = hostKeyOf(hostId);
  const client = clientForHost(anyClient, hostId);
  const [appearanceFailure, setAppearanceFailure] = useState<string | null>(null);
  // Hosts whose connection failed: their cards dim until a connection to them succeeds again.
  const [failedHosts, setFailedHosts] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    setFailedHosts((previous) => {
      if (previous.has(liveHostKey) === !isReachable) return previous;
      const next = new Set(previous);
      if (isReachable) next.delete(liveHostKey);
      else next.add(liveHostKey);
      return next;
    });
  }, [isReachable, liveHostKey]);
  const [cachedCards, setCachedCards] = useState<ReadonlyArray<RealmCard>>(() => readCachedRealmCards(resolvedStorage));
  const [liveState, setLiveState] = useState<{
    readonly hostKey: string;
    readonly realms: ReadonlyArray<Realm>;
  } | null>(null);
  const [activeByHost, setActiveByHost] = useState<Readonly<Record<string, RealmId>>>(() =>
    readActiveRealmsByHost(resolvedStorage),
  );

  // Scope live Realms to the current host key so switching hosts never flashes the previous host's list.
  const liveRealms =
    client !== null && liveState !== null && liveState.hostKey === liveHostKey ? liveState.realms : null;

  const handleLiveRealms = useCallback(
    (nextRealms: ReadonlyArray<Realm> | null) => {
      if (nextRealms === null) {
        setLiveState((previous) => (previous?.hostKey === liveHostKey ? null : previous));
        return;
      }
      setLiveState({ hostKey: liveHostKey, realms: nextRealms });
      setCachedCards(saveHostRealmCards(liveHostKey, hostName, nextRealms, resolvedStorage));
    },
    [hostName, liveHostKey, resolvedStorage],
  );

  const realms = useMemo(
    () => mergeRealmCards(liveHostKey, hostName, liveRealms, isReachable, cachedCards, failedHosts),
    [cachedCards, failedHosts, hostName, isReachable, liveHostKey, liveRealms],
  );

  const activeRealm = useMemo(() => {
    const hostCards = realms.filter((card) => card.hostId === liveHostKey);
    const rememberedId = Object.hasOwn(activeByHost, liveHostKey) ? activeByHost[liveHostKey] : null;
    const rememberedCard = rememberedId === null ? null : (hostCards.find((card) => card.id === rememberedId) ?? null);
    if (rememberedCard !== null) return rememberedCard;
    if (hostCards[0] !== undefined) return hostCards[0];
    return {
      ...defaultRealmCard,
      hostId: liveHostKey,
      hostName,
      reachable: isReachable,
    };
  }, [activeByHost, hostName, isReachable, liveHostKey, realms]);

  const activeRealmId = activeRealm.id;
  const isUnreachable = !isReachable || !activeRealm.reachable;

  const switchRealm = useCallback(
    (card: RealmCard) => {
      setActiveByHost(saveActiveRealmForHost(card.hostId, card.id, resolvedStorage));
      if (card.hostId !== liveHostKey) onChooseHost(hostIdFromKey(card.hostId));
    },
    [liveHostKey, onChooseHost, resolvedStorage],
  );

  const applyRealmUpdate = useCallback(
    (updated: Realm) => {
      setLiveState((previous) => {
        if (previous === null || previous.hostKey !== liveHostKey) return previous;
        const nextRealms = previous.realms.map((realm) => (realm.id === updated.id ? updated : realm));
        setCachedCards(saveHostRealmCards(liveHostKey, hostName, nextRealms, resolvedStorage));
        return { hostKey: liveHostKey, realms: nextRealms };
      });
    },
    [hostName, liveHostKey, resolvedStorage],
  );

  const updateAppearance = useCallback(
    (change: { readonly look?: RealmLook; readonly theme?: RealmTheme }) => {
      if (client === null) return;
      const before = liveRealms?.find((realm) => realm.id === activeRealmId);
      if (before === undefined) return;
      const attempted: Realm = { ...before, ...change };
      setAppearanceFailure(null);
      setLiveState((previous) =>
        previous === null || previous.hostKey !== liveHostKey
          ? previous
          : {
              hostKey: liveHostKey,
              realms: previous.realms.map((realm) => (realm.id === before.id ? attempted : realm)),
            },
      );
      void client.request({ _tag: "UpdateRealm", realmId: before.id, ...change }).then(applyRealmUpdate, (error) => {
        setLiveState((previous) =>
          previous === null || previous.hostKey !== liveHostKey
            ? previous
            : { hostKey: liveHostKey, realms: appearanceAfterFailure(previous.realms, before, attempted) },
        );
        setAppearanceFailure(
          `${before.name} kept its appearance: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
    },
    [activeRealmId, applyRealmUpdate, client, liveHostKey, liveRealms],
  );
  const updateActiveTheme = useCallback((theme: RealmTheme) => updateAppearance({ theme }), [updateAppearance]);
  const updateActiveLook = useCallback((look: RealmLook) => updateAppearance({ look }), [updateAppearance]);

  const value = useMemo<RealmContextValue>(
    () => ({
      activeRealm,
      activeRealmId,
      appearanceFailure,
      isUnreachable,
      realms,
      switchRealm,
      updateActiveLook,
      updateActiveTheme,
    }),
    [
      activeRealm,
      activeRealmId,
      appearanceFailure,
      isUnreachable,
      realms,
      switchRealm,
      updateActiveLook,
      updateActiveTheme,
    ],
  );

  return (
    <RealmContext.Provider value={value}>
      {client !== null && <LiveRealmsSubscription client={client} key={liveHostKey} onRealms={handleLiveRealms} />}
      {children}
    </RealmContext.Provider>
  );
}

/** Reads the active Realm, known Realm cards, and switching or theme actions from RealmProvider. */
export function useRealms(): RealmContextValue {
  return useContext(RealmContext);
}
