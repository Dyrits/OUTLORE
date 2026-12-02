import { type RealmCard, realmKeyOf } from "../realms";
import type { CrestPillRealm } from "./crestPill";

// The Crest pill's entries for the Realm cards of every known host, keyed by host and Realm together.

/** The side of a Crest pill target on a pointer screen, the WCAG 2.2 minimum target size. */
export const crestTargetSize = 24;

/** The side a target reaches on a phone, where a finger needs 44 points. */
const phoneTargetSize = 44;

/** The key of a Realm card in the Crest pill: its host and its id, as each host has its own default Realm `iskios`. */
export const crestKeyOf = (card: Pick<RealmCard, "hostId" | "id">): string => realmKeyOf(card);

/** The Crest pill's entries, each marked when its host could not be reached. */
export const crestPillRealmsOf = (cards: ReadonlyArray<RealmCard>): ReadonlyArray<CrestPillRealm> =>
  cards.map((card) => ({
    crest: card.crest,
    id: card.id,
    isReachable: card.isReachable,
    key: crestKeyOf(card),
    name: card.name,
  }));

/** The Realm card the pill reported, matched on host and id. */
export const realmCardOfKey = (cards: ReadonlyArray<RealmCard>, key: string): RealmCard | null =>
  cards.find((card) => crestKeyOf(card) === key) ?? null;

/** What a Crest names, aloud and on hover: the Realm, and whether its host is out of reach. */
export const crestLabelOf = (realm: Pick<CrestPillRealm, "isReachable" | "name">): string =>
  realm.isReachable ? realm.name : `${realm.name} (unreachable)`;

/** How far a Crest target's touch area reaches past its 24-point box: to 44 points on a phone, nothing elsewhere. */
export const phoneHitSlopOf = (isPhone: boolean): number => (isPhone ? (phoneTargetSize - crestTargetSize) / 2 : 0);
