import type { MissionId, ThreadId } from "@outlore/contracts";
import type { QuestPage } from "../foundation/pageNavigation";
import type { RitualFormTarget } from "../rituals/ritualFormNavigation";
import type { SettingsSectionId } from "../settings/settingsSections";
import { archiveParentOf, resumablePlaces } from "./navigation";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";

/**
 * Where a quest opened in a narrow window returns to on Back: the channel it was opened from, the Inbox or the
 * Chronicle it took the place of, the phone's list of quests, or the Archive. "chronicle" is a quest an Inbox row
 * named, which opens on what the row named; "inbox" is a quest reached from such a one, which opens as usual.
 */
export type QuestOrigin = "archive" | "channel" | "chronicle" | "inbox" | "quests";

/** The page each origin but the channel returns to; a quest with no origin returns to the Inbox. */
const originPlaces = { archive: "Archived", chronicle: "Inbox", inbox: "Inbox", quests: "Quests" } as const;

/** What a quest opened from the open one carries: the same page to go back to, without being the row's own quest. */
export const keptOriginOf = (origin: QuestOrigin | null): QuestOrigin | undefined =>
  origin === "chronicle" ? "inbox" : (origin ?? undefined);

/**
 * What the window asked of the channel's place (realm-workspaces, task 07): a fresh one each time the owner presses an
 * Outpost, or each time something points at the channel. Either gives an expanded panel's room back to the channel.
 */
export type ChannelRequest = { readonly isPointingAtChannel: boolean };

/** The window's destination, conversation page, and transient covering layers. */
export type Location = {
  place: Place;
  openMission: MissionId | null;
  openThread: ThreadId | null;
  selectedMission: MissionId | null;
  listedOutpost: OutpostListing | null;
  /**
   * The section of the Workshop the owner chose, or null for none: a window with a menu column then shows the first,
   * and a narrow one the list of them.
   */
  settingsSection: SettingsSectionId | null;
  isPermissionsOpen: boolean;
  /** Incremented each time the owner opens a quest the window did not have open. */
  openCount: number;
  /**
   * Incremented each time an errand is named, also the one already open, so the wide window shows its hidden panel
   * again for it (the narrow window and the phone do not read it).
   */
  errandOpenCount: number;
  questReturn: QuestOrigin | null;
  listRequest: { tab: "quests" | "errands" } | null;
  page: QuestPage;
  /** The Ritual form covering the conversation area (CHG-0643), or null when none is. */
  ritualForm: RitualFormTarget | null;
  /** The narrow window's New errand starter covering the open quest (CHG-0773). */
  isErrandStarterOpen: boolean;
  isChroniclerBudgetOpen: boolean;
  /** Where the owner was when the Workshop was opened from its icon; pressing the icon again goes back there. */
  workshopReturn: Location | null;
  /** What the window last asked of the channel's place, cleared by any other navigation (task 07). */
  channelRequest: ChannelRequest | null;
};

/** Events are the only way a page or frame changes the location. */
export type NavigationEvent =
  | { type: "place"; place: Place }
  | { type: "workshop" }
  | { type: "quest"; id: MissionId; origin?: QuestOrigin; shouldShowErrands?: boolean }
  | { type: "backFromQuest" }
  | { type: "thread"; missionId: MissionId; id: ThreadId | null; origin?: QuestOrigin }
  | { type: "select"; id: MissionId | null }
  | { type: "channel"; listing: OutpostListing | null; shouldShowQuests?: boolean; shouldRevealChannel?: boolean }
  // `left` names the quest being left: the event does nothing once the window shows another, or none.
  | { type: "parent"; quest: { workspaceId: string | null; workspaceName: string | null }; left?: MissionId }
  | { type: "close" }
  | { type: "host" }
  | { type: "page"; page: QuestPage }
  | { type: "ritualForm"; target: RitualFormTarget | null }
  | { type: "errandStarter"; isOpen: boolean }
  | { type: "permissions"; isOpen: boolean }
  | { type: "section"; section: SettingsSectionId | null }
  | { type: "chroniclerBudget"; isOpen: boolean }
  | { type: "restore"; location: Location };

// Unlike a `quest` event it counts no new opening of the quest already open, so stepping back from an errand is not
// undone by the errand being restored.
/** Shows a quest's own conversation. */
export const showQuestItself = (missionId: MissionId): NavigationEvent => ({ id: null, missionId, type: "thread" });

/** Starts without a quest; only destinations independent of a saved selection resume. */
export const initialLocation = (resumed: string | null): Location => ({
  channelRequest: null,
  errandOpenCount: 0,
  isChroniclerBudgetOpen: false,
  isErrandStarterOpen: false,
  isPermissionsOpen: false,
  listedOutpost: null,
  listRequest: null,
  openCount: 0,
  openMission: null,
  openThread: null,
  page: null,
  place: resumablePlaces.find((place) => place === resumed) ?? "Home",
  questReturn: null,
  ritualForm: null,
  selectedMission: null,
  settingsSection: null,
  workshopReturn: null,
});

/** Whether the Workshop is what the window shows: its place, with no quest open over it. */
export const isWorkshopOpenOf = ({ openMission, place }: Pick<Location, "openMission" | "place">): boolean =>
  place === "Settings" && openMission === null;

const uncovered = (location: Location): Location => ({
  ...location,
  channelRequest: null,
  isChroniclerBudgetOpen: false,
  isErrandStarterOpen: false,
  isPermissionsOpen: false,
  listRequest: null,
  page: null,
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
    if (isWorkshopOpenOf(location))
      return location.workshopReturn ?? navigate(location, { place: "Home", type: "place" });
    return {
      ...navigate(location, { place: "Settings", type: "place" }),
      workshopReturn: { ...location, workshopReturn: null },
    };
  }
  if (
    event.type === "parent" &&
    event.left !== undefined &&
    event.left !== location.openMission &&
    event.left !== location.selectedMission
  )
    return location;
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
      settingsSection: null,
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
      errandOpenCount: location.errandOpenCount + (event.id === null ? 0 : 1),
      openCount: location.openCount + (location.openMission === event.missionId ? 0 : 1),
      openMission: event.missionId,
      openThread: event.id,
      // An errand of the open quest keeps where the quest returns to; one opened from elsewhere carries its own origin.
      questReturn: event.origin ?? (location.openMission === event.missionId ? location.questReturn : null),
      selectedMission: null,
    };
  if (event.type === "backFromQuest") {
    // A quest opened from the channel returns to it, and any other to its origin's page (the phone's Back goes to the
    // outpost's channel with a `parent` event instead).
    if (location.questReturn === "channel")
      return { ...uncovered(location), listRequest: location.listRequest, openMission: null, openThread: null };
    return resolved(location, { place: originPlaces[location.questReturn ?? "chronicle"], type: "place" });
  }
  if (event.type === "close") return { ...uncovered(location), openMission: null, openThread: null };
  // A restored location keeps its destination; what was asked of the channel before the switch is not asked again
  // (task 07).
  if (event.type === "restore")
    return event.location.channelRequest === null ? event.location : { ...event.location, channelRequest: null };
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
  return { ...location, isChroniclerBudgetOpen: event.isOpen };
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
