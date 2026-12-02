import type { QuickOpenActionId } from "./quickOpenActions";
import type { QuickOpenEntry } from "./quickOpenEntries";

// What choosing a Quick open row asks the app to do (realm-workspaces, Quick open); pure, so it is unit-tested here.

/** What the app must do for the row the owner chose in Quick open. */
export type QuickOpenCommand =
  | { readonly kind: "openQuest"; readonly missionId: string; readonly topThreadId: string | null }
  | { readonly kind: "openErrand"; readonly missionId: string; readonly threadId: string }
  | { readonly kind: "splitErrand"; readonly missionId: string; readonly threadId: string }
  | { readonly kind: "openChannel"; readonly outpostId: string; readonly outpostTitle: string }
  | { readonly kind: "startQuestInOutpost"; readonly outpostId: string }
  | { readonly kind: "switchToRealmQuest"; readonly missionId: string; readonly realmId: string }
  | { readonly kind: "switchHostRealm"; readonly hostId: string; readonly realmId: string }
  | { readonly kind: "action"; readonly actionId: QuickOpenActionId };

/** Maps the chosen Quick open row to what the app must do; an Outpost starts a quest only while the list chooses one. */
export function commandOfEntry(entry: QuickOpenEntry, isChoosingOutpost: boolean): QuickOpenCommand {
  if (entry._tag === "Quest") {
    return entry.isCurrentRealm
      ? { kind: "openQuest", missionId: entry.questId, topThreadId: entry.topThreadId }
      : { kind: "switchToRealmQuest", missionId: entry.questId, realmId: entry.realmId };
  }
  if (entry._tag === "Errand") return { kind: "openErrand", missionId: entry.missionId, threadId: entry.threadId };
  if (entry._tag === "Outpost") {
    return isChoosingOutpost
      ? { kind: "startQuestInOutpost", outpostId: entry.outpostId }
      : { kind: "openChannel", outpostId: entry.outpostId, outpostTitle: entry.title };
  }
  if (entry._tag === "OtherHostRealm") return { hostId: entry.hostId, kind: "switchHostRealm", realmId: entry.realmId };
  return { actionId: entry.actionId, kind: "action" };
}

/** Maps a row chosen with the split key: an errand opens in a new split, and every other row opens as Enter does, since a quest's panes are its own. */
export function commandOfSplitEntry(entry: QuickOpenEntry, isChoosingOutpost: boolean): QuickOpenCommand {
  if (entry._tag === "Errand") return { kind: "splitErrand", missionId: entry.missionId, threadId: entry.threadId };
  return commandOfEntry(entry, isChoosingOutpost);
}
