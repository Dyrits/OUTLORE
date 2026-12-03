import { defaultRealmId, type RealmId, type StartEmptyQuest, type WorkspaceId } from "@outlore/contracts";
import type { RealmContextValue } from "./realmStoreTypes";

// What belongs to the active Realm: the one place the app filters a host's lists by Realm and names the Realm of something new (realm-workspaces).

/** Whether a quest or Outpost is in the Realm; a record from before Realms belongs to the default one. */
export const isInRealm = (item: { readonly realmId?: RealmId | undefined }, realmId: RealmId): boolean =>
  (item.realmId ?? defaultRealmId) === realmId;

type RealmRecord = { readonly realmId?: RealmId | undefined };

/** A host's listing of quests and Outposts cut down to one Realm's. */
export const realmListingOf = <Mission extends RealmRecord, Outpost extends RealmRecord, Listing>(
  listing: Listing & {
    readonly missions: ReadonlyArray<Mission>;
    readonly workspaces: ReadonlyArray<Outpost>;
  },
  realmId: RealmId,
) => ({
  ...listing,
  missions: listing.missions.filter((mission) => isInRealm(mission, realmId)),
  workspaces: listing.workspaces.filter((workspace) => isInRealm(workspace, realmId)),
});

/** The listing a channel reads: each Realm has its own Borderlands, and an Outpost's quests are all of its Realm. */
export const channelListingOf = <Mission extends RealmRecord, Outpost extends RealmRecord, Listing>(
  listing: Listing & {
    readonly missions: ReadonlyArray<Mission>;
    readonly workspaces: ReadonlyArray<Outpost>;
  },
  outpostId: string | null,
  realmId: RealmId,
) => (outpostId === null ? realmListingOf(listing, realmId) : listing);

/** The Realm to name for something new, or null while no card of the host is known, which lets the host take its default. */
export const creationRealmIdOf = (
  realms: Pick<RealmContextValue, "activeRealmId" | "hasActiveRealmCard">,
): RealmId | null => (realms.hasActiveRealmCard ? realms.activeRealmId : null);

/** The Realm field of a request that creates something, left out when there is none to name. */
export const realmPlacementOf = (realmId: RealmId | null): { readonly realmId?: RealmId } =>
  realmId === null ? {} : { realmId };

/**
 * Why a Borderlands quest cannot start in the Realm in view, or null while it can: a Realm that only stands in for the remembered one would receive a quest meant for another.
 */
export const borderlandsStartRefusalOf = (realms: Pick<RealmContextValue, "isActiveRealmStandIn">): string | null =>
  realms.isActiveRealmStandIn ? "This host's Realms are still loading. Start the quest again in a moment." : null;

/** The request that starts an empty quest: a Borderlands quest names its Realm, and an Outpost's own Realm is its quests'. */
export const emptyQuestRequestOf = ({
  outpostId,
  realmId,
  requestId,
}: {
  readonly outpostId: WorkspaceId | null;
  readonly realmId: RealmId | null;
  readonly requestId: string;
}): typeof StartEmptyQuest.Type => ({
  _tag: "StartEmptyQuest",
  outpostId,
  requestId,
  ...realmPlacementOf(outpostId === null ? realmId : null),
});
