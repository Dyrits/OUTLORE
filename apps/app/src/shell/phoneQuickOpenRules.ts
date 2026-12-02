import { defaultRealmId, type MissionSummary, type RealmId, type WorkspaceChoice } from "@outlore/contracts";
import type { RealmCard } from "../realms/realmCards";
import { isInRealm } from "../realms/realmScope";
import type {
  QuickOpenActionId,
  QuickOpenEntry,
  QuickOpenOtherHostRealm,
  QuickOpenOutpostItem,
  QuickOpenQuestItem,
} from "./quickOpen/quickOpenRules";

// The phone's Quick open sheet (realm-workspaces): the same rules as the desktop window, fed with the host's whole
// listing, so its search reaches the current Realm's quests and Outposts, the host's other Realms' quests, and the
// other hosts' Realm cards.

/** The quests Quick open searches, each with its Outpost and its Realm named from the host's Realm cards. */
export const quickOpenQuestsOf = (
  missions: ReadonlyArray<MissionSummary>,
  realmNames: ReadonlyMap<string, string>,
): ReadonlyArray<QuickOpenQuestItem> =>
  missions.map((mission) => {
    const realmId = mission.realmId ?? defaultRealmId;
    return {
      id: mission.id,
      outpostName: mission.workspaceName,
      realmId,
      realmName: realmNames.get(realmId) ?? realmId,
      state: mission.state,
      title: mission.title,
    };
  });

/** The Outposts Quick open searches, each with the Realm it belongs to. */
export const quickOpenOutpostsOf = (workspaces: ReadonlyArray<WorkspaceChoice>): ReadonlyArray<QuickOpenOutpostItem> =>
  workspaces.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    realmId: workspace.realmId ?? defaultRealmId,
  }));

/** The Realms of the hosts the device knows but is not on, offered by name only, from their Realm cards. */
export const quickOpenOtherHostRealmsOf = (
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

/** The card of one host's Realm, matched by host and Realm together because every host holds its own `iskios`. */
export const realmCardOf = (cards: ReadonlyArray<RealmCard>, hostId: string, realmId: string): RealmCard | null =>
  cards.find((card) => card.hostId === hostId && card.id === realmId) ?? null;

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

/** What the phone does with the Quick open entry the owner chooses. */
export type PhoneQuickOpenChoice =
  | { kind: "quest"; questId: string; realmId: string; shouldSwitchRealm: boolean }
  | { kind: "outpost"; outpostId: string; title: string }
  | { kind: "otherHostRealm"; hostId: string; realmId: string }
  | { kind: "action"; actionId: QuickOpenActionId };

/** Says what choosing a Quick open entry asks of the phone, or null while there is no entry to choose. */
export const phoneQuickOpenChoiceOf = (
  entry: QuickOpenEntry | null,
  currentRealmId: string,
): PhoneQuickOpenChoice | null => {
  if (entry === null) return null;
  if (entry._tag === "Quest")
    return {
      kind: "quest",
      questId: entry.questId,
      realmId: entry.realmId,
      shouldSwitchRealm: entry.realmId !== currentRealmId,
    };
  // The sheet is not given errands to search, so a row of one never appears.
  if (entry._tag === "Errand") return null;
  if (entry._tag === "Outpost") return { kind: "outpost", outpostId: entry.outpostId, title: entry.title };
  if (entry._tag === "OtherHostRealm") return { hostId: entry.hostId, kind: "otherHostRealm", realmId: entry.realmId };
  return { actionId: entry.actionId, kind: "action" };
};
