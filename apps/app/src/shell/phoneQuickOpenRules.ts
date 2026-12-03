import { MissionId, type MissionSummary, RealmId } from "@outlore/contracts";
import { isInRealm, type RealmCard, realmCardOf } from "../realms";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import type { QuickOpenActionId, QuickOpenRunners } from "./quickOpen";

// The phone's Quick open sheet (realm-workspaces): its items and commands are the desktop window's, and this module holds what the phone alone does with them.

/** The device's recent quests that the active Realm still lists, so a deleted, archived, or other Realm's quest never shows. */
export const recentQuestIdsOf = (
  recentIds: ReadonlyArray<string>,
  missions: ReadonlyArray<MissionSummary>,
  realmId: RealmId,
): ReadonlyArray<string> => {
  const listed = new Set<string>(
    missions.filter((mission) => isInRealm(mission, realmId)).map((mission) => mission.id),
  );
  return recentIds.filter((questId) => listed.has(questId));
};

/** The most recent quest to reopen, which is never the quest already open; null when there is none. */
export const reopenableQuestIdOf = (recentIds: ReadonlyArray<string>, openQuestId: string | null): string | null =>
  recentIds.find((questId) => questId !== openQuestId) ?? null;

/** What the phone's Quick open sheet can ask of the app around it. */
export type PhoneQuickOpenHost = {
  readonly cards: ReadonlyArray<RealmCard>;
  readonly close: () => void;
  readonly hostKey: string;
  readonly onOpenChannel: (listing: OutpostListing) => void;
  readonly onOpenMission: (missionId: MissionId) => void;
  readonly onOpenOutpostChooser: () => void;
  readonly onOpenQuestInRealm: (missionId: MissionId, realmId: RealmId) => void;
  readonly onPlace: (place: Place) => void;
  readonly onReopenRecent: () => void;
  readonly onStartQuest: () => void;
  readonly switchRealm: (card: RealmCard) => void;
};

/** What the phone runs for each kind of command and each built-in action; the sheet closes as it acts. */
export const phoneQuickOpenRunnersOf = (host: PhoneQuickOpenHost): QuickOpenRunners => {
  const leaveFor = (act: () => void) => {
    host.close();
    act();
  };
  const leaveForRealm = (hostId: string, realmId: string, enter: (card: RealmCard) => void) =>
    leaveFor(() => {
      const card = realmCardOf(host.cards, hostId, realmId);
      if (card !== null) enter(card);
    });
  const actions = {
    "new-outpost-quest": host.onOpenOutpostChooser,
    "new-quest": host.onStartQuest,
    "open-archive": () => host.onPlace("Archived"),
    "open-chronicle": () => host.onPlace("Chronicle"),
    "open-lore": () => host.onPlace("Lore"),
    "open-workshop": () => host.onPlace("Settings"),
    "reopen-pane": host.onReopenRecent,
  } satisfies Record<QuickOpenActionId, () => void>;
  // The sheet is given no errands to search and never chooses an Outpost, so those commands do not reach it.
  const unreached = () => {};
  return {
    action: ({ actionId }) => leaveFor(actions[actionId]),
    openChannel: ({ outpostId, outpostTitle }) =>
      leaveFor(() => host.onOpenChannel({ id: outpostId, name: outpostTitle })),
    openErrand: unreached,
    openQuest: ({ missionId }) => leaveFor(() => host.onOpenMission(MissionId.make(missionId))),
    splitErrand: unreached,
    startQuestInOutpost: unreached,
    switchHostRealm: ({ hostId, realmId }) => leaveForRealm(hostId, realmId, host.switchRealm),
    switchToRealmQuest: ({ missionId, realmId }) =>
      leaveForRealm(host.hostKey, realmId, (card) => {
        host.switchRealm(card);
        host.onOpenQuestInRealm(MissionId.make(missionId), RealmId.make(realmId));
      }),
  };
};
