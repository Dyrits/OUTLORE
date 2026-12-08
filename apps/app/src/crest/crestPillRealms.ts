import { type RealmCard, realmKeyOf } from "../realms";
import type { RealmContextValue } from "../realms/realmStoreTypes";
import type { CrestPillRealm } from "./crestPill";

// The Crest pill's entries for the Realm cards of every known host, keyed by host and Realm together.

/** The side of a Crest pill target on a pointer screen, the WCAG 2.2 minimum target size. */
export const crestTargetSize = 24;

/** The side a target reaches on a phone, where a finger needs 44 points. */
const phoneTargetSize = 44;

/** The key of a Realm card in the Crest pill: its host and its id, as each host has its own default Realm `iskios`. */
export const crestKeyOf = (card: Pick<RealmCard, "hostId" | "id">): string => realmKeyOf(card);

/** What the Realm context knows of the hosts beyond their cards: which Realms need the owner, and why a host is not reached. */
export type CrestSignals = Pick<RealmContextValue, "hostFailures" | "needsOwner">;

const noSignals: CrestSignals = { hostFailures: new Map(), needsOwner: new Map() };

/**
 * The Crest pill's entries, carrying the host name when Realms span multiple hosts, each one's reachability with the
 * reason when its host gave one, and whether it needs the owner (realm-workspaces, Batch 5).
 */
export const crestPillRealmsOf = (
  cards: ReadonlyArray<RealmCard>,
  signals: CrestSignals = noSignals,
): ReadonlyArray<CrestPillRealm> => {
  const hasMultipleHosts = new Set(cards.map((card) => card.hostId)).size > 1;
  return cards.map((card) => {
    const failure = card.isReachable ? void 0 : signals.hostFailures.get(card.hostId);
    return {
      crest: card.crest,
      ...(failure === void 0 ? {} : { failure }),
      hasAttention: (signals.needsOwner.get(realmKeyOf(card)) ?? 0) > 0,
      ...(hasMultipleHosts ? { hostName: card.hostName } : {}),
      id: card.id,
      isReachable: card.isReachable,
      key: crestKeyOf(card),
      name: card.name,
    };
  });
};

/** The Realm card the pill reported, matched on host and id. */
export const realmCardOfKey = (cards: ReadonlyArray<RealmCard>, key: string): RealmCard | null =>
  cards.find((card) => crestKeyOf(card) === key) ?? null;

/**
 * What a Crest names, aloud and on hover: the Realm, its host when disambiguated, whether it is out of reach and why,
 * and whether it needs the owner.
 */
export const crestLabelOf = (
  realm: Pick<CrestPillRealm, "failure" | "hasAttention" | "hostName" | "isReachable" | "name">,
): string => {
  const titled =
    realm.hostName !== undefined && realm.hostName.length > 0 ? `${realm.name} — ${realm.hostName}` : realm.name;
  // The reason is a sentence of its own, so its full stop goes inside the parentheses.
  const reason = (realm.failure ?? "").replace(/\.$/, "");
  const outOfReach = reason.length > 0 ? `unreachable: ${reason}` : "unreachable";
  const reached = realm.isReachable ? titled : `${titled} (${outOfReach})`;
  return realm.hasAttention === true ? `${reached}, needs you` : reached;
};

/** How far a Crest target's touch area reaches past its 24-point box: to 44 points on a phone, nothing elsewhere. */
export const phoneHitSlopOf = (isPhone: boolean): number => (isPhone ? (phoneTargetSize - crestTargetSize) / 2 : 0);
