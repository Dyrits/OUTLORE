import type { MissionId, ThreadId } from "@outlore/contracts";
import type { QuestPage } from "../foundation/pageNavigation";
import type { RitualFormTarget } from "../rituals/ritualFormNavigation";
import { initialSettingsSection, type SettingsSectionId } from "../settings/settingsSections";
import { archiveParentOf, resumablePlaces } from "./navigation";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";

/** Where a quest opened in a narrow window returns to on Back: the channel or the Chronicle it was opened from. */
export type QuestOrigin = "channel" | "chronicle";

/**
 * What the window asked of the channel's place (realm-workspaces, task 07): a fresh one each time the owner presses an
 * Outpost, which opens it as it was left, or each time something points at the channel, which shows the channel even
 * when its Outpost was left with it folded.
 */
export type ChannelRequest = { readonly isPointingAtChannel: boolean };

/** The window's destination, conversation page, and transient covering layers. */
export type Location = {
  place: Place;
  openMission: MissionId | null;
  openThread: ThreadId | null;
  selectedMission: MissionId | null;
  listedOutpost: OutpostListing | null;
  settingsSection: SettingsSectionId;
  isPermissionsOpen: boolean;
  openCount: number;
  questReturn: QuestOrigin | null;
  listRequest: { tab: "quests" | "errands" } | null;
  page: QuestPage;
  /** The Ritual form covering the conversation area (CHG-0643), or null when none is. */
  ritualForm: RitualFormTarget | null;
  /** The narrow window's New errand starter covering the open quest (CHG-0773). */
  isErrandStarterOpen: boolean;
  isChroniclerBudgetOpen: boolean;
  /** The narrow window's side menu (the hosts, Lore, Archive, Reserves, Settings) over the content. */
  isMenuOpen: boolean;
  /** Where the owner was when the Workshop was opened from its icon; pressing the icon again goes back there. */
  workshopReturn: Location | null;
  /** What the window last asked of the channel's place, cleared by any other navigation (task 07). */
  channelRequest: ChannelRequest | null;
  /** The thread Quick open asked to open in a new split, until the panes open it (realm-workspaces, Quick open). */
  pendingPaneSplit: ThreadId | null;
  /** Raised each time Reopen the last closed pane is asked for from outside the panes. */
  reopenPaneCount: number;
};

/** Events are the only way a page or frame changes the location. */
export type NavigationEvent =
  | { type: "place"; place: Place }
  | { type: "workshop" }
  | { type: "quest"; id: MissionId; origin?: QuestOrigin; shouldShowErrands?: boolean }
  | { type: "backFromQuest" }
  | { type: "thread"; missionId: MissionId; id: ThreadId | null; origin?: QuestOrigin; shouldSplitPane?: boolean }
  | { type: "select"; id: MissionId | null }
  | { type: "channel"; listing: OutpostListing | null; shouldShowQuests?: boolean; shouldRevealChannel?: boolean }
  | { type: "parent"; quest: { workspaceId: string | null; workspaceName: string | null } }
  | { type: "close" }
  | { type: "host" }
  | { type: "page"; page: QuestPage }
  | { type: "ritualForm"; target: RitualFormTarget | null }
  | { type: "errandStarter"; isOpen: boolean }
  | { type: "permissions"; isOpen: boolean }
  | { type: "section"; section: SettingsSectionId }
  | { type: "chroniclerBudget"; isOpen: boolean }
  | { type: "menu"; isOpen: boolean }
  | { type: "restore"; location: Location }
  | { type: "paneSplitHandled" }
  | { type: "reopenPane" };

/** Starts without a quest; only destinations independent of a saved selection resume. */
export const initialLocation = (resumed: string | null): Location => ({
  channelRequest: null,
  isChroniclerBudgetOpen: false,
  isErrandStarterOpen: false,
  isMenuOpen: false,
  isPermissionsOpen: false,
  listedOutpost: null,
  listRequest: null,
  openCount: 0,
  openMission: null,
  openThread: null,
  page: null,
  pendingPaneSplit: null,
  place: resumablePlaces.find((place) => place === resumed) ?? "Home",
  questReturn: null,
  reopenPaneCount: 0,
  ritualForm: null,
  selectedMission: null,
  settingsSection: initialSettingsSection,
  workshopReturn: null,
});

const uncovered = (location: Location): Location => ({
  ...location,
  channelRequest: null,
  isChroniclerBudgetOpen: false,
  isErrandStarterOpen: false,
  isMenuOpen: false,
  isPermissionsOpen: false,
  listRequest: null,
  page: null,
  pendingPaneSplit: null,
  questReturn: null,
  ritualForm: null,
});

/** The events that go to another destination, after which the Workshop icon no longer has a place to go back to. */
const leavingEvents: ReadonlyArray<NavigationEvent["type"]> = [
  "place",
  "quest",
  "thread",
  "close",
  "backFromQuest",
  "host",
  "channel",
  "parent",
];

/** Resolves navigation atomically so no newly opened destination remains behind an old layer. */
export const navigate = (location: Location, event: NavigationEvent): Location => {
  if (event.type === "workshop") {
    // Pressed while open, the icon closes the Workshop and returns to where the owner was before it.
    if (location.place === "Settings" && location.openMission === null)
      return location.workshopReturn ?? navigate(location, { place: "Home", type: "place" });
    return {
      ...navigate(location, { place: "Settings", type: "place" }),
      workshopReturn: { ...location, workshopReturn: null },
    };
  }
  const next = resolved(location, event);
  return leavingEvents.includes(event.type) ? { ...next, workshopReturn: null } : next;
};

const resolved = (location: Location, event: Exclude<NavigationEvent, { type: "workshop" }>): Location => {
  if (event.type === "place")
    return {
      ...uncovered(location),
      openMission: null,
      openThread: null,
      place: event.place,
      selectedMission: null,
      settingsSection: initialSettingsSection,
    };
  if (event.type === "quest")
    return {
      ...uncovered(location),
      listRequest: event.shouldShowErrands
        ? { tab: "errands" }
        : event.origin === "channel"
          ? location.listRequest
          : null,
      openCount: location.openCount + 1,
      openMission: event.id,
      openThread: null,
      questReturn: event.origin ?? null,
      selectedMission: null,
    };
  if (event.type === "thread")
    return {
      ...uncovered(location),
      openCount: location.openCount + (location.openMission === event.missionId ? 0 : 1),
      openMission: event.missionId,
      openThread: event.id,
      pendingPaneSplit: event.shouldSplitPane === true ? event.id : null,
      // An errand of the open quest keeps where the quest returns to; one opened from elsewhere carries its own origin.
      questReturn: event.origin ?? (location.openMission === event.missionId ? location.questReturn : null),
      selectedMission: null,
    };
  if (event.type === "backFromQuest")
    // A quest opened from the channel returns to it; one opened from the Chronicle, or from the phone's bar, returns to
    // the Chronicle (the bar's Back goes to the outpost's channel with a `parent` event instead).
    return location.questReturn === "channel"
      ? { ...uncovered(location), listRequest: location.listRequest, openMission: null, openThread: null }
      : { ...resolved(location, { place: "Chronicle", type: "place" }) };
  if (event.type === "close") return { ...uncovered(location), openMission: null, openThread: null };
  // A restored location keeps its destination; what was asked of the panes before the switch is not asked again, and
  // what was asked of the channel is not asked again either (task 07).
  if (event.type === "restore") {
    const restored =
      event.location.channelRequest === null ? event.location : { ...event.location, channelRequest: null };
    return restored.pendingPaneSplit === null && restored.reopenPaneCount === location.reopenPaneCount
      ? restored
      : { ...restored, pendingPaneSplit: null, reopenPaneCount: location.reopenPaneCount };
  }
  if (event.type === "host")
    return {
      ...uncovered(location),
      listedOutpost: null,
      openMission: null,
      openThread: null,
      selectedMission: null,
    };
  if (event.type === "channel")
    return {
      ...resolved(location, { place: "Channel", type: "place" }),
      channelRequest: { isPointingAtChannel: event.shouldRevealChannel === true },
      listedOutpost: event.listing,
      listRequest: event.shouldShowQuests ? { tab: "quests" } : null,
    };
  if (event.type === "parent") {
    const parent = archiveParentOf(event.quest);
    return { ...resolved(location, { place: parent.place, type: "place" }), listedOutpost: parent.listing };
  }
  if (event.type === "select") return { ...location, selectedMission: event.id };
  if (event.type === "page") return { ...location, page: event.page };
  // The form covers the conversation area without leaving the destination beneath it, so Back returns to what was
  // there; whatever was layered over that destination closes, as any newly opened screen's does.
  if (event.type === "ritualForm")
    return event.target === null
      ? { ...location, ritualForm: null }
      : { ...uncovered(location), ritualForm: event.target };
  if (event.type === "errandStarter") return { ...location, isErrandStarterOpen: event.isOpen };
  if (event.type === "permissions") return { ...location, isPermissionsOpen: event.isOpen };
  if (event.type === "section") return { ...location, settingsSection: event.section };
  if (event.type === "chroniclerBudget") return { ...location, isChroniclerBudgetOpen: event.isOpen };
  if (event.type === "paneSplitHandled") return { ...location, pendingPaneSplit: null };
  if (event.type === "reopenPane") return { ...location, reopenPaneCount: location.reopenPaneCount + 1 };
  return { ...location, isMenuOpen: event.isOpen };
};

/** The panel follows the destination and page, without copying the frame's layer state. */
export const panelScopeOf = (location: Location) => ({
  isPermissionsOpen: location.isPermissionsOpen,
  openCount: location.openCount,
  openMission: location.openMission,
  openThread: location.openThread,
  outpost: location.place === "Channel" ? (location.listedOutpost?.id ?? null) : null,
  page: location.page,
  place: location.place,
  section: location.place === "Settings" ? location.settingsSection : null,
});
