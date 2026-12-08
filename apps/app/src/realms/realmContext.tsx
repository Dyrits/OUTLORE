import { defaultRealmId } from "@outlore/contracts";
import { createContext, type ReactNode, useContext, useEffect, useRef, useSyncExternalStore } from "react";
import type { ServiceClient } from "../foundation/client";
import { type CardStorage, defaultRealmCard, deviceCardStorage } from "./realmCards";
import { createRealmStore, type RealmContextValue, type RealmStore } from "./realmStore";
import { type HostWatchSource, useHostWatch } from "./useHostWatch";
import { useLiveNeedsOwner } from "./useLiveNeedsOwner";

// Active Realm context wrapping the plain-TS RealmStore (realm-workspaces, ADR 0030).

const defaultRealmContextValue: RealmContextValue = {
  activeRealm: defaultRealmCard,
  activeRealmId: defaultRealmId,
  appearanceFailure: null,
  hasActiveRealmCard: false,
  hostFailures: new Map(),
  isActiveRealmListed: false,
  isActiveRealmStandIn: false,
  isUnreachable: false,
  markActiveRealm: () => () => true,
  needsOwner: new Map(),
  realms: [defaultRealmCard],
  rereadRealms: () => {},
  switchRealm: () => {},
  updateActiveLook: () => {},
  updateActiveTheme: () => {},
};

const RealmContext = createContext<RealmContextValue>(defaultRealmContextValue);

/** Props for RealmProvider connecting live host Realms with cached cards from other hosts, or binding a pre-built store. */
export type RealmProviderProps =
  | {
      readonly children?: ReactNode;
      readonly store: RealmStore;
    }
  | {
      readonly children?: ReactNode;
      readonly client: ServiceClient | null;
      readonly hostId: string | null;
      readonly hostName: string;
      readonly isReachable: boolean;
      readonly knownHostKeys?: ReadonlySet<string> | null;
      readonly onChooseHost: (hostId: string | null) => void;
      readonly readChosenHostId?: () => string | null;
      readonly storage?: CardStorage;
      readonly store?: undefined;
      /** The window's hosts, for the watch links to every other paired host (realm-workspaces, Batch 5). */
      readonly watch?: HostWatchSource | null;
    };

/** Provides the active Realm, merged Realm cards across known hosts, and in-place or cross-host switching. */
export function RealmProvider(props: RealmProviderProps) {
  const ownedStoreRef = useRef<RealmStore | null>(null);
  const externalStore = props.store;
  const resolveStore = (): RealmStore => {
    if (externalStore !== undefined) return externalStore;
    if (ownedStoreRef.current === null) {
      ownedStoreRef.current = createRealmStore(
        {
          client: props.client,
          hostId: props.hostId,
          hostName: props.hostName,
          isReachable: props.isReachable,
          knownHostKeys: props.knownHostKeys ?? null,
          onChooseHost: props.onChooseHost,
          readChosenHostId: props.readChosenHostId ?? null,
        },
        props.storage ?? deviceCardStorage,
      );
    }
    return ownedStoreRef.current;
  };
  const activeStore = resolveStore();

  useEffect(() => {
    if (externalStore !== undefined) return;
    activeStore.start();
    return () => activeStore.dispose();
  }, [activeStore, externalStore]);

  const client = props.store === undefined ? props.client : null;
  const hostId = props.store === undefined ? props.hostId : null;
  const hostName = props.store === undefined ? props.hostName : "";
  const isReachable = props.store === undefined ? props.isReachable : true;
  const knownHostKeys = props.store === undefined ? (props.knownHostKeys ?? null) : null;
  const onChooseHost = props.store === undefined ? props.onChooseHost : null;
  const readChosenHostId = props.store === undefined ? (props.readChosenHostId ?? null) : null;
  useHostWatch(activeStore, props.store === undefined ? (props.watch ?? null) : null, hostId);

  useEffect(() => {
    if (externalStore !== undefined || onChooseHost === null) return;
    activeStore.setConnection({
      client,
      hostId,
      hostName,
      isReachable,
      knownHostKeys,
      onChooseHost,
      readChosenHostId,
    });
  }, [
    activeStore,
    client,
    externalStore,
    hostId,
    hostName,
    isReachable,
    knownHostKeys,
    onChooseHost,
    readChosenHostId,
  ]);

  const stored = useSyncExternalStore(activeStore.subscribe, activeStore.getSnapshot, activeStore.getSnapshot);
  // The store knows the watched hosts' counts; the selected host's come from its own Inboxes.
  const value = useLiveNeedsOwner(stored, client, isReachable);
  return <RealmContext.Provider value={value}>{props.children}</RealmContext.Provider>;
}

/** Reads the active Realm, known Realm cards, and switching or theme actions from RealmProvider. */
export function useRealms(): RealmContextValue {
  return useContext(RealmContext);
}
