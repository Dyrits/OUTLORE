import { defaultRealmId, type MissionId, type RealmId, type ThreadId } from "@outlore/contracts";
import type { Location, NavigationEvent } from "./location";
import type { OutpostListing } from "./questTree";

// What the phone's bar remembers (CHG-0773): the outpost, quest and errand the owner chose. The bar shows the Quests tab
// once an outpost is chosen and the Errands tab once a quest is, and each tab returns to its choice. The rules are plain
// functions, so they run in Node and the bar only draws what they say.

/** An outpost as the bar names it: `id` is null for the Borderlands, whose quests belong to no outpost. */
export type PhoneOutpost = { readonly id: string | null; readonly name: string };

/** The outpost, quest and errand the bar holds; each is null until chosen, and a quest or errand belongs to the ones before it. */
export type PhoneSelection = {
  readonly errand: ThreadId | null;
  readonly quest: MissionId | null;
  readonly outpost: PhoneOutpost | null;
};

/** Nothing chosen: the bar shows the Chronicle and Outposts tabs only. */
export const emptySelection: PhoneSelection = { errand: null, outpost: null, quest: null };

/** The name the Borderlands carry in the bar and its sheets. */
export const borderlandsName = "Borderlands";

/** The outpost a channel's listing stands for: no listing is the Borderlands. */
export const outpostOfListing = (listing: OutpostListing | null): PhoneOutpost =>
  listing === null ? { id: null, name: borderlandsName } : { id: listing.id, name: listing.name };

/** The listing a channel opens for an outpost, which is null for the Borderlands. */
export const listingOfOutpost = (outpost: PhoneOutpost): OutpostListing | null =>
  outpost.id === null ? null : { id: outpost.id, name: outpost.name };

/** The outpost a quest belongs to, from the mission list, or null while the quest is not in it yet. */
export const questOutpostOf = (
  mission: { workspaceId: string | null; workspaceName: string | null } | null,
): PhoneOutpost | null =>
  mission === null ? null : { id: mission.workspaceId, name: mission.workspaceName ?? borderlandsName };

const isSameOutpost = (first: PhoneOutpost | null, second: PhoneOutpost | null) =>
  first === null || second === null ? first === second : first.id === second.id && first.name === second.name;

/**
 * The selection after the screen shown: a quest or errand on show chooses itself and its outpost, and an outpost's channel
 * chooses the outpost, keeping the quest and errand only while the outpost is the same. Any other screen leaves the
 * selection as it was, so the tabs still lead back. The same value comes back when nothing changed.
 */
export const selectionOf = (
  previous: PhoneSelection,
  location: Pick<Location, "listedOutpost" | "openMission" | "openThread" | "place">,
  questOutpost: PhoneOutpost | null,
): PhoneSelection => {
  if (location.openMission !== null) {
    const outpost = questOutpost ?? previous.outpost;
    const errand = location.openThread ?? (previous.quest === location.openMission ? previous.errand : null);
    const isSame =
      previous.quest === location.openMission && previous.errand === errand && isSameOutpost(previous.outpost, outpost);
    return isSame ? previous : { errand, outpost, quest: location.openMission };
  }
  if (location.place !== "Channel") return previous;
  const outpost = outpostOfListing(location.listedOutpost);
  if (isSameOutpost(previous.outpost, outpost)) return previous;
  return { errand: null, outpost, quest: null };
};

/** Keeps only the active Realm's quests and Outposts, treating pre-Realm items as belonging to the default Realm. */
export const realmActiveOf = <
  MissionItem extends { readonly id: MissionId; readonly realmId?: RealmId },
  WorkspaceItem extends { readonly id: string; readonly realmId?: RealmId },
>(
  active: { readonly missions: ReadonlyArray<MissionItem>; readonly workspaces: ReadonlyArray<WorkspaceItem> },
  realmId: RealmId,
): { readonly missions: ReadonlyArray<MissionItem>; readonly workspaces: ReadonlyArray<WorkspaceItem> } => {
  const isInRealm = (item: { readonly realmId?: RealmId }) => (item.realmId ?? defaultRealmId) === realmId;
  return {
    missions: active.missions.filter(isInRealm),
    workspaces: active.workspaces.filter(isInRealm),
  };
};

/**
 * Drops archived or deleted outposts, quests and errands from the bar's memory once they are no longer on show, so the
 * tabs never point to gone items. Returns the same value when everything remembered is still valid.
 */
export const reconcileSelection = (
  selection: PhoneSelection,
  active: {
    readonly missions: ReadonlyArray<{ readonly id: MissionId }>;
    readonly workspaces: ReadonlyArray<{ readonly id: string }>;
  },
  location: Pick<Location, "openMission" | "openThread">,
  questThreads?: {
    readonly missionId: MissionId;
    readonly threads: ReadonlyArray<{
      readonly id: ThreadId;
      readonly isArchived?: boolean;
      readonly parentId: ThreadId | null;
    }>;
  } | null,
): PhoneSelection => {
  if (
    selection.outpost !== null &&
    selection.outpost.id !== null &&
    !active.workspaces.some((workspace) => workspace.id === selection.outpost?.id)
  )
    return emptySelection;
  if (
    selection.quest !== null &&
    location.openMission !== selection.quest &&
    !active.missions.some((mission) => mission.id === selection.quest)
  )
    return { errand: null, outpost: selection.outpost, quest: null };
  if (
    selection.errand !== null &&
    location.openThread !== selection.errand &&
    questThreads !== null &&
    questThreads !== undefined &&
    questThreads.missionId === selection.quest &&
    !questThreads.threads.some(
      (thread) => thread.id === selection.errand && thread.parentId !== null && thread.isArchived !== true,
    )
  )
    return { errand: null, outpost: selection.outpost, quest: selection.quest };
  return selection;
};

/** Which of a tab's choices a sheet offers. */
export type ChoiceKind = "outpost" | "quest" | "errand";

/** The tabs of the bar that choose something. */
export type ChoosingTab = "outposts" | "quests" | "errands";

/** The bar's four tabs: the Chronicle, and the outpost, quest and errand chosen, each landing in its chat. */
export type PhoneTab = "chronicle" | ChoosingTab;

/** What tapping a choosing tab asks of the frame: dismiss an open sheet, navigate to its choice, or open a sheet. */
export type TabTapOutcome =
  | { readonly kind: "dismiss" }
  | { readonly event: NavigationEvent; readonly kind: "navigate" }
  | { readonly choice: ChoiceKind; readonly kind: "choose" };

const kindOf: Record<ChoosingTab, ChoiceKind> = { errands: "errand", outposts: "outpost", quests: "quest" };

/**
 * What a tab does when it is held: it opens the sheet that chooses what the tab stands for. A tab whose parent is not
 * chosen yet asks for the parent first, though the bar shows no such tab.
 */
export const heldChoiceOf = (tab: ChoosingTab, selection: PhoneSelection): ChoiceKind => {
  if (tab !== "outposts" && selection.outpost === null) return "outpost";
  if (tab === "errands" && selection.quest === null) return "quest";
  return kindOf[tab];
};

/**
 * What a tab does when it is tapped: tapping the tab already on show only puts a sheet away; otherwise it shows its
 * choice when there is one, as a navigation event, or opens the sheet that makes it.
 */
export const tappedTabOf = (
  tab: ChoosingTab,
  selection: PhoneSelection,
  activeTab: PhoneTab | null = null,
): TabTapOutcome => {
  if (activeTab === tab) return { kind: "dismiss" };
  if (tab === "outposts" && selection.outpost !== null)
    return { event: { listing: listingOfOutpost(selection.outpost), type: "channel" }, kind: "navigate" };
  if (tab === "quests" && selection.quest !== null)
    return { event: { id: null, missionId: selection.quest, type: "thread" }, kind: "navigate" };
  if (tab === "errands" && selection.quest !== null && selection.errand !== null)
    return { event: { id: selection.errand, missionId: selection.quest, type: "thread" }, kind: "navigate" };
  return { choice: heldChoiceOf(tab, selection), kind: "choose" };
};

/** Whether the Quests and Errands tabs are on the bar: each follows its parent's choice, and an open quest keeps Quests visible. */
export const barSlotsOf = (selection: PhoneSelection) => ({
  hasErrands: selection.quest !== null,
  hasQuests: selection.outpost !== null || selection.quest !== null,
});

/** The icons of the Quests and Errands tabs: each the list's own while nothing is chosen, else that quest's or errand's own. */
export const barIconsOf = (selection: PhoneSelection) => ({
  // So the bar says what it returns to: the crossed swords and the three branches, or the one sword and the one branch.
  errands: selection.errand === null ? ("errands" as const) : ("errand" as const),
  quests: selection.quest === null ? ("swords" as const) : ("sword" as const),
});

/** One entry a sheet offers: an outpost, a quest, or an errand of the chosen quest. */
export type Choice =
  | { readonly kind: "outpost"; readonly outpost: PhoneOutpost }
  | { readonly id: MissionId; readonly kind: "quest" }
  | { readonly id: ThreadId; readonly kind: "errand" };

/** What choosing an entry of a sheet asks of the window, which then lands in that entry's chat. */
export const chosenEventOf = (choice: Choice, selection: PhoneSelection): NavigationEvent | null => {
  if (choice.kind === "outpost") return { listing: listingOfOutpost(choice.outpost), type: "channel" };
  // A quest opens as its own thread, so choosing the one on show keeps its conversation as it is.
  if (choice.kind === "quest") return { id: null, missionId: choice.id, type: "thread" };
  return selection.quest === null ? null : { id: choice.id, missionId: selection.quest, type: "thread" };
};
