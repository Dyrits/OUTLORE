import { defaultRealmId, type ErrandMatch, type MissionSummary, type WorkspaceChoice } from "@outlore/contracts";
import type { RealmCard } from "../../realms/realmCards";
import type {
  QuickOpenErrandItem,
  QuickOpenOtherHostRealm,
  QuickOpenOutpostItem,
  QuickOpenQuestItem,
} from "./quickOpenEntries";

// The desktop's Quick open items (realm-workspaces): quests of every Realm of the host with their Crests, the
// Outposts, the errands the host found, and the other hosts' Realm cards by name only.

/** The quests Quick open searches: each with its Outpost, its Realm, its Crest when it is not the active one, and its top thread. */
export const quickOpenQuestItemsOf = (
  missions: ReadonlyArray<MissionSummary>,
  realmCards: ReadonlyArray<RealmCard>,
  activeHostKey: string,
): ReadonlyArray<QuickOpenQuestItem> => {
  const cardsOfHost = new Map(
    realmCards.filter((card) => card.hostId === activeHostKey).map((card) => [card.id, card] as const),
  );
  return missions.map((mission) => {
    const realmId = mission.realmId ?? defaultRealmId;
    const card = cardsOfHost.get(realmId);
    return {
      ...(card === undefined ? {} : { crest: card.crest }),
      id: mission.id,
      outpostName: mission.workspaceName,
      realmId,
      realmName: card?.name ?? realmId,
      state: mission.state,
      title: mission.title,
      topThreadId: mission.topThreadId,
    };
  });
};

/** The Outposts Quick open searches, each with the Realm it belongs to. */
export const quickOpenOutpostItemsOf = (
  workspaces: ReadonlyArray<WorkspaceChoice>,
): ReadonlyArray<QuickOpenOutpostItem> =>
  workspaces.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    realmId: workspace.realmId ?? defaultRealmId,
  }));

/** The Realms of the hosts the device knows but is not on, offered by name only, from their Realm cards. */
export const quickOpenOtherHostRealmItemsOf = (
  cards: ReadonlyArray<RealmCard>,
  activeHostKey: string,
): ReadonlyArray<QuickOpenOtherHostRealm> =>
  cards
    .filter((card) => card.hostId !== activeHostKey)
    .map((card) => ({
      hostId: card.hostId,
      hostName: card.hostName,
      isReachable: card.isReachable,
      realmId: card.id,
      realmName: card.name,
    }));

/** The errands the host found, as Quick open rows: where to open each, and the quest and Outpost it belongs to. */
export const quickOpenErrandItemsOf = (matches: ReadonlyArray<ErrandMatch>): ReadonlyArray<QuickOpenErrandItem> =>
  matches.map((match) => ({
    missionId: match.missionId,
    outpostName: match.outpostName,
    questTitle: match.questTitle,
    state: match.state,
    threadId: match.threadId,
    title: match.title,
  }));
