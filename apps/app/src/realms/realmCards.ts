import {
  defaultRealmCrest,
  defaultRealmId,
  defaultRealmLook,
  defaultRealmName,
  defaultRealmTheme,
  type Realm,
  RealmCrest,
  RealmId,
  RealmLook,
  RealmTheme,
} from "@outlore/contracts";
import { Option, Schema } from "effect";

// Device-side Realm card cache: stores only Realm cards (never Outposts, quests, or lore) across known hosts (ADR 0030).

/** Storage key for the device's cached Realm cards across known hosts. */
export const realmCardsStorageKey = "outlore:realm-cards-1";

/** Storage key for the last active Realm identifier remembered per host. */
export const activeRealmsStorageKey = "outlore:active-realms-1";

/** Host key representing the local computer when no paired host id is active. */
export const localHostKey = "local";

/** Normalizes a nullable host identifier into a stable string key for Realm cards. */
export const hostKeyOf = (hostId: string | null): string => hostId ?? localHostKey;

/** Converts a card's host key back to the nullable host identifier used by host connections. */
export const hostIdFromKey = (hostKey: string): string | null => (hostKey === localHostKey ? null : hostKey);

/** Minimal Realm metadata cached on a device for switching across known hosts. */
export type RealmCard = {
  readonly crest: RealmCrest;
  readonly hostId: string;
  readonly hostName: string;
  readonly id: RealmId;
  readonly look: RealmLook;
  readonly name: string;
  readonly position: number;
  readonly reachable: boolean;
  readonly theme: RealmTheme;
};

/** Persistence adapter for cached Realm cards on one device. */
export interface CardStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
}

/** Browser storage adapter that safely ignores unavailable or failing localStorage. */
export const browserCardStorage: CardStorage = {
  getItem: (key) => {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Ignore storage quota or privacy-mode errors so switching Realms keeps working in memory.
    }
  },
};

/** Creates an in-memory CardStorage adapter for tests and non-persistent environments. */
export function createMemoryCardStorage(initial: Readonly<Record<string, string>> = {}): CardStorage {
  const entries = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
  };
}

/** Fallback Iskios Realm card used before a host responds or in isolated component tests. */
export const defaultRealmCard: RealmCard = {
  crest: defaultRealmCrest,
  hostId: localHostKey,
  hostName: "This computer",
  id: defaultRealmId,
  look: defaultRealmLook,
  name: defaultRealmName,
  position: 0,
  reachable: true,
  theme: defaultRealmTheme,
};

const StoredRealmCard = Schema.Struct({
  crest: RealmCrest,
  hostId: Schema.String,
  hostName: Schema.String,
  id: RealmId,
  look: RealmLook,
  name: Schema.String,
  position: Schema.Number,
  theme: RealmTheme,
});
type StoredRealmCard = typeof StoredRealmCard.Type;

const decodeStoredCard = Schema.decodeUnknownOption(StoredRealmCard);

const compareByPosition = (current: { readonly position: number }, next: { readonly position: number }): number =>
  current.position - next.position;

const storedCardOf = (card: RealmCard): StoredRealmCard => ({
  crest: card.crest,
  hostId: card.hostId,
  hostName: card.hostName,
  id: card.id,
  look: card.look,
  name: card.name,
  position: card.position,
  theme: card.theme,
});

/** Projects a full host Realm record down to a RealmCard without content or companion configuration. */
export function cardOfRealm(realm: Realm, hostId: string, hostName: string, reachable: boolean): RealmCard {
  return {
    crest: realm.crest,
    hostId,
    hostName,
    id: realm.id,
    look: realm.look,
    name: realm.name,
    position: realm.position,
    reachable,
    theme: realm.theme,
  };
}

/** Reads all valid cached Realm cards from storage, marking each unreachable until a live host confirms it. */
export function readCachedRealmCards(storage: CardStorage = browserCardStorage): ReadonlyArray<RealmCard> {
  const raw = storage.getItem(realmCardsStorageKey);
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const cards: RealmCard[] = [];
  for (const item of parsed) {
    const decoded = decodeStoredCard(item);
    if (Option.isSome(decoded)) cards.push({ ...decoded.value, reachable: false });
  }
  return cards;
}

/** Replaces the cached Realm cards for one host while keeping every other known host's cards intact. */
export function saveHostRealmCards(
  hostId: string,
  hostName: string,
  realms: ReadonlyArray<Realm>,
  storage: CardStorage = browserCardStorage,
): ReadonlyArray<RealmCard> {
  const otherHostCards = readCachedRealmCards(storage).filter((card) => card.hostId !== hostId);
  const hostCards = [...realms].sort(compareByPosition).map((realm) => cardOfRealm(realm, hostId, hostName, false));
  const combined = [...otherHostCards, ...hostCards];
  storage.setItem(realmCardsStorageKey, JSON.stringify(combined.map(storedCardOf)));
  return combined;
}

/** Removes all cached Realm cards belonging to one forgotten or unpaired host. */
export function removeHostRealmCards(
  hostId: string,
  storage: CardStorage = browserCardStorage,
): ReadonlyArray<RealmCard> {
  const remaining = readCachedRealmCards(storage).filter((card) => card.hostId !== hostId);
  storage.setItem(realmCardsStorageKey, JSON.stringify(remaining.map(storedCardOf)));
  return remaining;
}

/** Merges the connected host's live Realms in display order with cached cards of other known hosts. */
export function mergeRealmCards(
  liveHostId: string,
  liveHostName: string,
  liveRealms: ReadonlyArray<Realm> | null,
  liveReachable: boolean,
  cachedCards: ReadonlyArray<RealmCard>,
): ReadonlyArray<RealmCard> {
  const shouldUseLive = liveRealms !== null && (liveRealms.length > 0 || liveReachable);
  const liveHostCards = shouldUseLive
    ? [...liveRealms]
        .sort(compareByPosition)
        .map((realm) => cardOfRealm(realm, liveHostId, liveHostName, liveReachable))
    : cachedCards
        .filter((card) => card.hostId === liveHostId)
        .sort(compareByPosition)
        .map((card) => ({ ...card, hostName: liveHostName, reachable: liveReachable }));

  const otherHostOrder: string[] = [];
  const otherHosts = new Map<string, RealmCard[]>();
  for (const card of cachedCards) {
    if (card.hostId === liveHostId) continue;
    const existing = otherHosts.get(card.hostId);
    if (existing === undefined) {
      otherHostOrder.push(card.hostId);
      otherHosts.set(card.hostId, [{ ...card, reachable: false }]);
    } else {
      existing.push({ ...card, reachable: false });
    }
  }

  const otherHostCards: RealmCard[] = [];
  for (const otherHostId of otherHostOrder) {
    const group = otherHosts.get(otherHostId);
    if (group !== undefined) otherHostCards.push(...group.sort(compareByPosition));
  }

  return [...liveHostCards, ...otherHostCards];
}

const decodeRealmId = Schema.decodeUnknownOption(RealmId);

/** Reads the map of last active Realm identifiers remembered per host from storage. */
export function readActiveRealmsByHost(storage: CardStorage = browserCardStorage): Readonly<Record<string, RealmId>> {
  const raw = storage.getItem(activeRealmsStorageKey);
  if (raw === null) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const result: Record<string, RealmId> = {};
  for (const [hostKey, value] of Object.entries(parsed)) {
    const decoded = decodeRealmId(value);
    if (Option.isSome(decoded)) result[hostKey] = decoded.value;
  }
  return result;
}

/** Saves the last active Realm identifier remembered for one host into storage. */
export function saveActiveRealmForHost(
  hostId: string,
  realmId: RealmId,
  storage: CardStorage = browserCardStorage,
): Readonly<Record<string, RealmId>> {
  const next = { ...readActiveRealmsByHost(storage), [hostId]: realmId };
  storage.setItem(activeRealmsStorageKey, JSON.stringify(next));
  return next;
}
