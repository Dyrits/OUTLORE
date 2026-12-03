import { MissionId, RealmId } from "@outlore/contracts";
import { useMemo } from "react";
import type { ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { listRecentQuestIds } from "./arrangement";
import {
  phoneQuickOpenChoiceOf,
  quickOpenOtherHostRealmsOf,
  quickOpenOutpostsOf,
  quickOpenQuestsOf,
  realmCardOf,
  recentQuestIdsOf,
  reopenableQuestIdOf,
} from "./phoneQuickOpenRules";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import { QuickOpenModal } from "./quickOpen";
import type { QuickOpenEntry } from "./quickOpen/quickOpenRules";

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
  const realmNames = useMemo(
    () => new Map(realms.filter((card) => card.hostId === hostKey).map((card) => [card.id, card.name] as const)),
    [hostKey, realms],
  );
  const quests = useMemo(
    () => (data === null ? null : quickOpenQuestsOf(data.missions, realmNames)),
    [data, realmNames],
  );
  const outposts = useMemo(() => (data === null ? null : quickOpenOutpostsOf(data.workspaces)), [data]);
  const otherHostRealms = useMemo(() => quickOpenOtherHostRealmsOf(realms, hostKey), [hostKey, realms]);
  const recentQuestIds = useMemo(
    () => (isOpen && data !== null ? recentQuestIdsOf(listRecentQuestIds(hostKey), data.missions, activeRealmId) : []),
    [activeRealmId, data, hostKey, isOpen],
  );
  const choose = (entry: QuickOpenEntry) => {
    const choice = phoneQuickOpenChoiceOf(entry, activeRealmId);
    if (choice === null) return;
    onClose();
    if (choice.kind === "quest") {
      if (!choice.shouldSwitchRealm) {
        onOpenMission(MissionId.make(choice.questId));
        return;
      }
      const card = realmCardOf(realms, hostKey, choice.realmId);
      if (card === null) return;
      switchRealm(card);
      onOpenQuestInRealm(MissionId.make(choice.questId), RealmId.make(choice.realmId));
      return;
    }
    if (choice.kind === "outpost") {
      onOpenChannel({ id: choice.outpostId, name: choice.title });
      return;
    }
    if (choice.kind === "otherHostRealm") {
      const card = realmCardOf(realms, choice.hostId, choice.realmId);
      if (card !== null) switchRealm(card);
      return;
    }
    if (choice.actionId === "open-archive") onPlace("Archived");
    else if (choice.actionId === "open-chronicle") onPlace("Chronicle");
    else if (choice.actionId === "open-lore") onPlace("Lore");
    else if (choice.actionId === "open-workshop") onPlace("Settings");
    else if (choice.actionId === "new-outpost-quest") onOpenOutpostChooser();
    else if (choice.actionId === "new-quest") onStartQuest();
    else if (choice.actionId === "reopen-pane") onReopenRecent();
  };
  return (
    <QuickOpenModal
      canReopenPane={reopenableQuestIdOf(recentQuestIds, openMissionId) !== null}
      currentRealmId={activeRealmId}
      failure={failure}
      isNarrow
      isVisible={isOpen}
      onClose={onClose}
      onSelect={choose}
      otherHostRealms={otherHostRealms}
      outposts={outposts ?? []}
      quests={quests ?? []}
      recentQuestIds={recentQuestIds}
    />
  );
}
