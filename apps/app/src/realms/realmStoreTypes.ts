import type { Realm, RealmId, RealmLook, RealmTheme } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import type { RealmCard } from "./realmCards";

// Types and pure helpers for the Realm store (ADR 0030).

/** Active Realm state, merged host cards, and actions exposed by RealmProvider. */
export type RealmContextValue = {
  readonly activeRealm: RealmCard;
  readonly activeRealmId: RealmId;
  /** Why the last theme or Look change did not reach the host, or null; the change is then undone on this device. */
  readonly appearanceFailure: string | null;
  /** Whether a live or cached Realm card exists for the active host; false lets ThemeProvider keep its device fallback. */
  readonly hasActiveRealmCard: boolean;
  readonly isUnreachable: boolean;
  readonly realms: ReadonlyArray<RealmCard>;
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
};

/** Subscribable Realm store owned by RealmProvider and driven directly in tests. */
export interface RealmStore {
  readonly dispose: () => void;
  readonly getSnapshot: () => RealmContextValue;
  readonly setConnection: (next: RealmStoreConnection) => void;
  readonly start: () => void;
  readonly subscribe: (listener: () => void) => () => void;
}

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
