import type { RealmCard } from "../realms/realmCards";
import type { CrestPillRealm } from "./crestPill";

// The Crest pill's entries for the Realm cards of every known host, keyed by host and Realm together.

/** The key of a Realm card in the Crest pill: its host and its id, as each host has its own default Realm `iskios`. */
export const crestKeyOf = (card: Pick<RealmCard, "hostId" | "id">): string => `${card.hostId}/${card.id}`;

/** The Crest pill's entries, each dimmed when its host could not be reached. */
export const crestPillRealmsOf = (cards: ReadonlyArray<RealmCard>): ReadonlyArray<CrestPillRealm> =>
  cards.map((card) => ({
    crest: card.crest,
    id: card.id,
    isReachable: card.reachable,
    key: crestKeyOf(card),
    name: card.name,
  }));

/** The Realm card the pill reported, matched on host and id. */
export const realmCardOfKey = (cards: ReadonlyArray<RealmCard>, key: string): RealmCard | undefined =>
  cards.find((card) => crestKeyOf(card) === key);
