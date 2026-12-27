import { settingsSectionOf } from "../settings/settingsSections";
import { type Location, type NavigationEvent, showQuestItself } from "./location";
import { menuPlaces, type Place } from "./placeCatalog";

// The phone shell: four tabs under the narrow window, always the same, and the screens behind them. The rules of what
// shows, which tab is lit and what Back does are plain functions, so they run in Node and the frame only draws what they
// say.

/** One of the four tabs. */
export type PhoneTab = "inbox" | "outposts" | "quests" | "more";

/** The tabs in the bar's order, each with its name and the list it opens. */
export const phoneTabs: ReadonlyArray<{ readonly id: PhoneTab; readonly label: string; readonly place: Place }> = [
  { id: "inbox", label: "Inbox", place: "Inbox" },
  { id: "outposts", label: "Outposts", place: "Outposts" },
  { id: "quests", label: "Quests", place: "Quests" },
  { id: "more", label: "More", place: "More" },
];

/** The narrow window as the location and the quest panel make it. */
export type PhoneShell = {
  /** Whether the tabs show: not under a form, the quest panel or the Workshop, which have their own way out. */
  readonly hasBar: boolean;
  /** Whether the screen is a tab's first one, which draws its own large heading, so the frame draws no top bar. */
  readonly isRoot: boolean;
  /** The tab that is lit, or null where no tab shows. */
  readonly tab: PhoneTab | null;
  /** What the top bar names, or null where the screen hands it a header of its own. */
  readonly title: string | null;
};

const covered: PhoneShell = { hasBar: false, isRoot: false, tab: null, title: null };

/** What closes one layer over the narrow window's content: a navigation event, or closing the quest panel. */
export type PhoneCover = NavigationEvent | { readonly type: "closeDetails" };

/** The layers over the narrow window's content, topmost first: whether one is up, how it closes, and whether it hides the tabs. */
const covers: ReadonlyArray<{
  close: PhoneCover;
  shouldHideBar: boolean;
  isUp: (location: Location, isDetailsOpen: boolean) => boolean;
}> = [
  { close: { target: null, type: "ritualForm" }, isUp: ({ ritualForm }) => ritualForm !== null, shouldHideBar: true },
  {
    close: { isOpen: false, type: "errandStarter" },
    isUp: (location) => location.isErrandStarterOpen,
    shouldHideBar: true,
  },
  {
    close: { isOpen: false, type: "chroniclerBudget" },
    isUp: (location) => location.isChroniclerBudgetOpen,
    shouldHideBar: false,
  },
  { close: { type: "closeDetails" }, isUp: (_, isDetailsOpen) => isDetailsOpen, shouldHideBar: true },
];

const coversUpOf = (location: Location, isDetailsOpen: boolean) =>
  covers.filter((cover) => cover.isUp(location, isDetailsOpen));

/** The tab an open quest lights: the one it was opened from. */
const questTabOf = (location: Location): PhoneTab => {
  if (location.questReturn === "chronicle" || location.questReturn === "inbox") return "inbox";
  if (location.questReturn === "archive") return "more";
  return location.questReturn === "channel" ? "outposts" : "quests";
};

const rootOf = (tab: PhoneTab): PhoneShell => ({ hasBar: true, isRoot: true, tab, title: null });

const workshopTitleOf = ({ isPermissionsOpen, settingsSection }: Location) => {
  if (isPermissionsOpen) return "Permissions";
  return settingsSection === null ? "Workshop" : settingsSectionOf(settingsSection).label;
};

/** Says what the narrow window shows: whether the tabs do, the lit one, and the top bar. `showsDetails` is whether the quest's side panel takes the content's place. */
export const phoneShellOf = (location: Location, showsDetails: boolean): PhoneShell => {
  const hiding = coversUpOf(location, showsDetails).filter((cover) => cover.shouldHideBar);
  // The errand starter hides the tabs over a quest only, and names itself in the top bar when nothing else covers it.
  if (hiding.some((cover) => cover.close.type !== "errandStarter")) return covered;
  if (hiding.length > 0 && location.openMission !== null) return { ...covered, title: "New errand" };
  if (location.openMission !== null) return { hasBar: true, isRoot: false, tab: questTabOf(location), title: null };
  const { place } = location;
  if (place === "Channel") return { hasBar: true, isRoot: false, tab: "outposts", title: null };
  if (place === "Outposts") return rootOf("outposts");
  if (place === "Quests") return rootOf("quests");
  if (place === "More") return rootOf("more");
  if (place === "Settings") return { ...covered, title: workshopTitleOf(location) };
  const page = menuPlaces.find((entry) => entry.place === place);
  if (page !== undefined) return { hasBar: true, isRoot: false, tab: "more", title: page.label };
  // Home, the Chronicle and the Inbox are all the Inbox on a phone.
  return rootOf("inbox");
};

/** What the phone's Back (the hardware button, gesture or drawn button) asks: a navigation event, closing a full-screen sheet, or closing the quest panel. */
export type PhoneBack = PhoneCover | { readonly type: "closeSheet" };

/** The Outpost an open quest belongs to: `id` is null for the Borderlands. */
export type QuestOutpost = { readonly id: string | null; readonly name: string | null };

const placeEventOf = (place: Place): NavigationEvent => ({ place, type: "place" });

/**
 * What Back does on the phone: it peels the topmost layer or goes up one level, so it never leaves the app from a
 * screen that has somewhere to go back to: an errand to its quest, a quest to the list it was opened from or to its
 * Outpost's channel, a channel to the Outposts, a section of the Workshop to its list, a page of More to More, and
 * another tab to the Inbox. Null on the Inbox,
 * the root, where Back leaves the app. `outpost` is the open quest's, or null while the listing has not named it, and
 * `isSheetOpen` whether a full-screen sheet (Quick open) shows.
 */
export const phoneBackOf = (
  location: Location,
  showsDetails: boolean,
  outpost: QuestOutpost | null,
  isSheetOpen = false,
): PhoneBack | null => {
  if (isSheetOpen) return { type: "closeSheet" };
  const [topmost] = coversUpOf(location, showsDetails);
  if (topmost !== undefined) return topmost.close;
  if (location.openMission !== null) {
    if (location.page !== null) return { page: null, type: "page" };
    if (location.openThread !== null) return showQuestItself(location.openMission);
    const isFromList = location.questReturn !== null && location.questReturn !== "channel";
    if (isFromList || outpost === null) return { type: "backFromQuest" };
    return { quest: { workspaceId: outpost.id, workspaceName: outpost.name }, type: "parent" };
  }
  if (location.isPermissionsOpen) return { isOpen: false, type: "permissions" };
  // A section of the Workshop goes back to the Workshop's list.
  if (location.place === "Settings" && location.settingsSection !== null) return { section: null, type: "section" };
  const { tab, isRoot } = phoneShellOf(location, showsDetails);
  if (isRoot) return tab === "inbox" ? null : placeEventOf("Inbox");
  if (location.place === "Channel") return placeEventOf("Outposts");
  return placeEventOf("More");
};
