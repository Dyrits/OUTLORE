import type { MissionId, RealmId } from "@outlore/contracts";
import type { Location } from "./location";
import {
  emptySelection,
  type PhoneSelection,
  questOutpostOf,
  realmActiveOf,
  reconcileSelection,
  selectionOf,
} from "./phoneSelection";

// The phone bar's memory across Realms: switching the Realm closes what the previous one had open (ADR 0030).

/** What the bar remembers, and the Realm it was remembered in. */
export type PhoneBarMemory = { readonly realmId: RealmId; readonly selection: PhoneSelection };

type Placed = { readonly realmId?: RealmId };

type Listing = {
  readonly missions: ReadonlyArray<
    Placed & { readonly id: MissionId; readonly workspaceId: string | null; readonly workspaceName: string | null }
  >;
  readonly workspaces: ReadonlyArray<Placed & { readonly id: string }>;
};

type QuestThreads = Parameters<typeof reconcileSelection>[3];

const showsOutside = (location: Location, realm: Listing): boolean => {
  const { listedOutpost, openMission, place, workshopReturn } = location;
  if (workshopReturn !== null && showsOutside(workshopReturn, realm)) return true;
  if (openMission !== null) return !realm.missions.some((mission) => mission.id === openMission);
  const outpostId = place === "Channel" ? (listedOutpost?.id ?? null) : null;
  return outpostId !== null && !realm.workspaces.some((workspace) => workspace.id === outpostId);
};

/**
 * The bar's memory for the screen on show in the active Realm. After a switch the bar holds nothing of the previous Realm's
 * choices right away, and asks for a screen the new Realm's listing says shows the previous Realm to close; it takes the
 * new Realm only then, so no later render restores what was left behind. The same memory comes back when nothing changed.
 */
export const followRealm = (
  memory: PhoneBarMemory,
  screen: {
    readonly activeRealmId: RealmId;
    readonly listed: Listing | null;
    readonly location: Location;
    readonly questDetail: QuestThreads;
  },
): { readonly memory: PhoneBarMemory; readonly shouldCloseLocation: boolean } => {
  const { activeRealmId, listed, location, questDetail } = screen;
  const isSwitching = memory.realmId !== activeRealmId;
  const realm = listed === null ? null : realmActiveOf(listed, activeRealmId);
  if (isSwitching && (realm === null || showsOutside(location, realm))) {
    // Nothing is decided before the listing arrives, and nothing of the previous Realm stays selectable until it does.
    const held = memory.selection === emptySelection ? memory : { ...memory, selection: emptySelection };
    return { memory: held, shouldCloseLocation: realm !== null };
  }
  const open = realm?.missions.find((mission) => mission.id === location.openMission) ?? null;
  const followed = selectionOf(isSwitching ? emptySelection : memory.selection, location, questOutpostOf(open));
  const selection = realm === null ? followed : reconcileSelection(followed, realm, location, questDetail);
  const isSame = !isSwitching && selection === memory.selection;
  return { memory: isSame ? memory : { realmId: activeRealmId, selection }, shouldCloseLocation: false };
};
