import type { MissionId, RealmId } from "@outlore/contracts";
import { useMemo } from "react";
import type { ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { listRecentQuestIds } from "./outpostViews";
import { phoneQuickOpenRunnersOf, recentQuestIdsOf, reopenableQuestIdOf } from "./phoneQuickOpenRules";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import {
  commandOfEntry,
  QuickOpenModal,
  quickOpenOtherHostRealmItemsOf,
  quickOpenOutpostItemsOf,
  quickOpenQuestItemsOf,
  runQuickOpenCommand,
} from "./quickOpen";

/**
 * The phone's Quick open (realm-workspaces): the side menu's search opens it as a full-screen sheet over everything,
 * searching the host's quests and Outposts across its Realms the same way the desktop window does.
 */
export function PhoneQuickOpen({
  client,
  failure,
  isOpen,
  onClose,
  onOpenChannel,
  onOpenMission,
  onOpenOutpostChooser,
  onOpenQuestInRealm,
  onPlace,
  onReopenRecent,
  onStartQuest,
  openMissionId,
}: {
  client: ServiceClient;
  /** Why the last quest start was refused, shown in the sheet; null shows nothing. */
  failure: string | null;
  isOpen: boolean;
  onClose: () => void;
  /** Opens an Outpost's channel, whose Quests tab starts a quest in it. */
  onOpenChannel: (listing: OutpostListing) => void;
  onOpenMission: (missionId: MissionId) => void;
  /** Opens the Outposts chooser, where the owner picks the Outpost to start a quest in. */
  onOpenOutpostChooser: () => void;
  /** Opens a quest of another Realm of the host, switching to that Realm first. */
  onOpenQuestInRealm: (missionId: MissionId, realmId: RealmId) => void;
  onPlace: (place: Place) => void;
  /** Reopens the device's most recently opened quest, the phone's form of reopening the last closed pane. */
  onReopenRecent: () => void;
  onStartQuest: () => void;
  /** The quest on show, which the reopen action never offers again. */
  openMissionId: MissionId | null;
}) {
  const { activeRealm, activeRealmId, realms, switchRealm } = useRealms();
  const hostKey = activeRealm.hostId;
  const { data } = useServiceQuery(client, isOpen ? listedMissions : null);
  const quests = useMemo(
    () => (data === null ? null : quickOpenQuestItemsOf(data.missions, realms, hostKey)),
    [data, hostKey, realms],
  );
  const outposts = useMemo(() => (data === null ? null : quickOpenOutpostItemsOf(data.workspaces)), [data]);
  const otherHostRealms = useMemo(() => quickOpenOtherHostRealmItemsOf(realms, hostKey), [hostKey, realms]);
  const recentQuestIds = useMemo(
    () => (isOpen && data !== null ? recentQuestIdsOf(listRecentQuestIds(hostKey), data.missions, activeRealmId) : []),
    [activeRealmId, data, hostKey, isOpen],
  );
  const runners = phoneQuickOpenRunnersOf({
    cards: realms,
    close: onClose,
    hostKey,
    onOpenChannel,
    onOpenMission,
    onOpenOutpostChooser,
    onOpenQuestInRealm,
    onPlace,
    onReopenRecent,
    onStartQuest,
    switchRealm,
  });
  return (
    <QuickOpenModal
      canReopenPane={reopenableQuestIdOf(recentQuestIds, openMissionId) !== null}
      currentRealmId={activeRealmId}
      failure={failure}
      isNarrow
      isVisible={isOpen}
      onClose={onClose}
      onSelect={(entry) => runQuickOpenCommand(commandOfEntry(entry, false), runners)}
      otherHostRealms={otherHostRealms}
      outposts={outposts ?? []}
      quests={quests ?? []}
      recentQuestIds={recentQuestIds}
    />
  );
}
