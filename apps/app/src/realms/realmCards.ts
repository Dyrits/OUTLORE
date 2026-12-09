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
import { deviceStorage } from "../foundation/deviceStorage";

// Device-side Realm card cache: stores only Realm cards (never Outposts, quests, or lore) across known hosts (ADR 0030).

/** Storage key for the device's cached Realm cards across known hosts; `-2` holds Crests by number (ADR 0035). */
export const realmCardsStorageKey = "outlore:realm-cards-2";

// The cards of builds that drew Crests from a hue and an emblem: dropped, and refilled when each host connects.
const formerRealmCardsStorageKey = "outlore:realm-cards-1";

/** Host key representing the local computer when no paired host id is active. */
export const localHostKey = "local";

/** Normalizes a nullable host identifier into a stable string key for Realm cards. */
export const hostKeyOf = (hostId: string | null): string => hostId ?? localHostKey;

/** Converts a card's host key back to the nullable host identifier used by host connections. */
export const hostIdFromKey = (hostKey: string): string | null => (hostKey === localHostKey ? null : hostKey);

/** A Realm as the device tells it apart across hosts: each host has its own default Realm `iskios`. */
export type RealmKey = { readonly hostId: string; readonly id: RealmId };

/** The text form of a RealmKey, for React keys and storage. */
export const realmKeyOf = (key: Pick<RealmKey, "hostId" | "id">): string => `${key.hostId}/${key.id}`;

/** Minimal Realm metadata cached on a device for switching across known hosts. */
export type RealmCard = RealmKey & {
  readonly crest: RealmCrest;
  readonly hostName: string;
  readonly look: RealmLook;
  readonly name: string;
  readonly position: number;
  readonly isReachable: boolean;
  readonly theme: RealmTheme;
};

/** The card of one host's Realm, matched by host and Realm together because every host holds its own `iskios`. */
export const realmCardOf = (cards: ReadonlyArray<RealmCard>, hostId: string, realmId: string): RealmCard | null =>
  cards.find((card) => card.hostId === hostId && card.id === realmId) ?? null;

/** Persistence adapter for cached Realm cards on one device. */
export interface CardStorage {
  readonly getItem: (key: string) => string | null;
  /** Absent from a storage that cannot remove, which then keeps the former cards it held. */
  readonly removeItem?: (key: string) => void;
  readonly setItem: (key: string, value: string) => void;
}

/** The device's own store (the browser's on web, the secure store on a phone), which ignores refused writes. */
export const deviceCardStorage: CardStorage = deviceStorage;

/** Creates an in-memory CardStorage adapter for tests and non-persistent environments. */
export function createMemoryCardStorage(initial: Readonly<Record<string, string>> = {}): CardStorage {
  const entries = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => entries.get(key) ?? null,
    removeItem: (key) => {
      entries.delete(key);
    },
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
  isReachable: true,
  look: defaultRealmLook,
  name: defaultRealmName,
  position: 0,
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

/** What a Realm card is made from: a host's full Realm record, or what a watch link tells of it. */
export type RealmCardSource = Pick<Realm, "crest" | "id" | "look" | "name" | "position" | "theme">;

/** Projects a host Realm down to a RealmCard without content or companion configuration. */
export function cardOfRealm(realm: RealmCardSource, hostId: string, hostName: string, isReachable: boolean): RealmCard {
  return {
    crest: realm.crest,
    hostId,
    hostName,
    id: realm.id,
    isReachable,
    look: realm.look,
    name: realm.name,
    position: realm.position,
    theme: realm.theme,
  };
}

/** Reads all valid cached Realm cards from storage, marking each unreachable until a live host confirms it. */
export function readCachedRealmCards(storage: CardStorage = deviceCardStorage): ReadonlyArray<RealmCard> {
  if (storage.getItem(formerRealmCardsStorageKey) !== null) storage.removeItem?.(formerRealmCardsStorageKey);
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
    if (Option.isSome(decoded)) cards.push({ ...decoded.value, isReachable: false });
  }
  return cards;
}

/**
 * Replaces the cached Realm cards for one host while keeping every other host's cards. A running store passes its own
 * cards as `current`, which then stand for the cache, so storage that refuses writes never brings back what it dropped.
 */
export function saveHostRealmCards(
  hostId: string,
  hostName: string,
  realms: ReadonlyArray<RealmCardSource>,
  storage: CardStorage = deviceCardStorage,
  current: ReadonlyArray<RealmCard> | null = null,
): ReadonlyArray<RealmCard> {
  const otherHostCards = (current ?? readCachedRealmCards(storage)).filter((card) => card.hostId !== hostId);
  const hostCards = [...realms].sort(compareByPosition).map((realm) => cardOfRealm(realm, hostId, hostName, false));
  const combined = [...otherHostCards, ...hostCards];
  storage.setItem(realmCardsStorageKey, JSON.stringify(combined.map(storedCardOf)));
  return combined;
}

/** Removes all cached Realm cards belonging to one forgotten or unpaired host. */
export function removeHostRealmCards(
  hostId: string,
  storage: CardStorage = deviceCardStorage,
): ReadonlyArray<RealmCard> {
  const remaining = readCachedRealmCards(storage).filter((card) => card.hostId !== hostId);
  storage.setItem(realmCardsStorageKey, JSON.stringify(remaining.map(storedCardOf)));
  return remaining;
}

/**
 * Keeps the cached cards of the hosts in `knownHostKeys` and drops the rest, so a host no longer paired leaves no Realm
 * behind; nothing is written when no card goes.
 */
export function pruneRealmCards(
  knownHostKeys: ReadonlySet<string>,
  storage: CardStorage = deviceCardStorage,
  current: ReadonlyArray<RealmCard> | null = null,
): ReadonlyArray<RealmCard> {
  const cards = current ?? readCachedRealmCards(storage);
  const kept = cards.filter((card) => knownHostKeys.has(card.hostId));
  if (kept.length === cards.length) return cards;
  storage.setItem(realmCardsStorageKey, JSON.stringify(kept.map(storedCardOf)));
  return kept;
}

/**
 * Merges the connected host's live Realms in display order with cached cards of other known hosts, which show as reachable
 * until a connection to their host has failed (`failedHosts`).
 */
export function mergeRealmCards(
  liveHostId: string,
  liveHostName: string,
  liveRealms: ReadonlyArray<Realm> | null,
  isLiveReachable: boolean,
  cachedCards: ReadonlyArray<RealmCard>,
  failedHosts: ReadonlySet<string> = new Set(),
): ReadonlyArray<RealmCard> {
  const shouldUseLive = liveRealms !== null && (liveRealms.length > 0 || isLiveReachable);
  const liveHostCards = shouldUseLive
    ? [...liveRealms]
        .sort(compareByPosition)
        .map((realm) => cardOfRealm(realm, liveHostId, liveHostName, isLiveReachable))
    : cachedCards
        .filter((card) => card.hostId === liveHostId)
        .sort(compareByPosition)
        .map((card) => ({ ...card, hostName: liveHostName, isReachable: isLiveReachable }));

  const otherHostOrder: string[] = [];
  const otherHosts = new Map<string, RealmCard[]>();
  for (const card of cachedCards) {
    if (card.hostId === liveHostId) continue;
    const existing = otherHosts.get(card.hostId);
    if (existing === undefined) {
      otherHostOrder.push(card.hostId);
      otherHosts.set(card.hostId, [{ ...card, isReachable: !failedHosts.has(card.hostId) }]);
    } else {
      existing.push({ ...card, isReachable: !failedHosts.has(card.hostId) });
    }
  }

  const otherHostCards: RealmCard[] = [];
  for (const otherHostId of otherHostOrder) {
    const group = otherHosts.get(otherHostId);
    if (group !== undefined) otherHostCards.push(...group.sort(compareByPosition));
  }

  return [...liveHostCards, ...otherHostCards];
}
