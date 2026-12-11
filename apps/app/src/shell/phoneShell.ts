import type { Location, NavigationEvent } from "./location";
import type { PhoneOutpost, PhoneTab } from "./phoneSelection";
import { menuPlaces, type Place } from "./placeCatalog";

export type { PhoneTab } from "./phoneSelection";

// The phone shell (CHG-0773): a floating bar of tabs over the narrow window that grows as the owner chooses, and a side
// menu of the other places. The rules of what shows, which tab is lit and what Back does are plain functions, so they
// run in Node and the frame only draws what they say.

/** The tabs in the bar's order, with the name each carries (the Chronicle shows its icon alone). */
export const phoneTabs: ReadonlyArray<{ id: PhoneTab; label: string }> = [
  { id: "chronicle", label: "Chronicle" },
  { id: "outposts", label: "Outposts" },
  { id: "quests", label: "Quests" },
  { id: "errands", label: "Errands" },
];

/** The narrow window as the location and the quest panel make it. */
export type PhoneShell = {
  /** Whether the bar shows: not under a form or the quest panel, which have their own buttons. */
  hasBar: boolean;
  /** Whether the content keeps clear of the bar because it cannot scroll beneath it, as a conversation, whose composer sits above it. */
  isClearOfBar: boolean;
  /** The tab that is lit, or null on a screen that belongs to none (the places of the side menu). */
  tab: PhoneTab | null;
  /** What the top bar names, or null where the conversation's own header does. */
  title: string | null;
};

/** The screens that scroll beneath the bar with room left at their foot; any other screen is kept clear of it. */
const scrollsBeneathBar: ReadonlySet<Place> = new Set(["Home", "Chronicle", "Archived", "Lore", "Reserves"]);

const withoutBar: PhoneShell = { hasBar: false, isClearOfBar: false, tab: null, title: null };

/** What closes one layer over the narrow window's content: a navigation event, or closing the quest panel. */
export type PhoneCover = NavigationEvent | { type: "closeDetails" };

/** The layers over the narrow window's content, topmost first: whether one is up, how it closes, and whether it should hide the bar. */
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

/**
 * What closes everything that hides the bar, topmost first: a Ritual form, the New errand starter, and the quest panel,
 * which may still be open beneath a form. None of them changes the quest or screen on show, so a chooser opened with them
 * stays open.
 */
export const barCoversOf = (location: Location, isDetailsOpen: boolean): ReadonlyArray<PhoneCover> =>
  coversUpOf(location, isDetailsOpen)
    .filter((cover) => cover.shouldHideBar)
    .map((cover) => cover.close);

/** Says what the narrow window shows: whether the bar does, the lit tab, and the top bar's title. `showsDetails` is whether the quest's side panel takes the content's place. */
export const phoneShellOf = (location: Location, showsDetails: boolean): PhoneShell => {
  const hiding = barCoversOf(location, showsDetails);
  // The errand starter hides the bar over a quest only, and names itself in the top bar when nothing else covers it.
  if (hiding.some((cover) => cover.type !== "errandStarter")) return withoutBar;
  if (hiding.length > 0 && location.openMission !== null)
    return { hasBar: false, isClearOfBar: false, tab: null, title: "New errand" };
  if (location.openMission !== null)
    return {
      hasBar: true,
      isClearOfBar: true,
      tab: location.openThread === null ? "quests" : "errands",
      title: null,
    };
  const { place } = location;
  if (place === "Channel") return { hasBar: true, isClearOfBar: true, tab: "outposts", title: null };
  const isOnChronicle = place === "Home" || place === "Chronicle";
  // A place the side menu opened is named in the top bar.
  const menuPlace = menuPlaces.find((entry) => entry.place === place);
  return {
    hasBar: true,
    isClearOfBar: !scrollsBeneathBar.has(place),
    tab: isOnChronicle ? "chronicle" : null,
    title: isOnChronicle ? "Chronicle" : (menuPlace?.label ?? null),
  };
};

/** What the phone's Back (the hardware button or gesture) asks: a navigation event, closing the chooser sheet, closing a full-screen sheet, or closing the quest panel. */
export type PhoneBack = PhoneCover | { type: "closeChooser" } | { type: "closeSheet" };

/**
 * What Back does on the phone: it peels the topmost layer or goes up one level, so it never leaves the app from a
 * screen that has somewhere to go back to: an errand to its quest, a quest to its outpost's chat (or the Chronicle it was
 * opened from), an outpost's chat and a place of the side menu to the Chronicle. Null on the Chronicle, the root, where
 * Back leaves the app. `outpost` is the outpost the bar holds, which a quest returns to, `isChooserOpen` whether a
 * chooser sheet shows, and `isSheetOpen` whether a full-screen sheet (Quick open) shows.
 */
export const phoneBackOf = (
  location: Location,
  showsDetails: boolean,
  outpost: PhoneOutpost | null,
  isChooserOpen = false,
  isSheetOpen = false,
): PhoneBack | null => {
  if (location.isMenuOpen) return { isOpen: false, type: "menu" };
  if (isChooserOpen) return { type: "closeChooser" };
  if (isSheetOpen) return { type: "closeSheet" };
  const [topmost] = coversUpOf(location, showsDetails);
  if (topmost !== undefined) return topmost.close;
  if (location.openMission !== null) {
    if (location.page !== null) return { page: null, type: "page" };
    if (location.openThread !== null) return { id: null, missionId: location.openMission, type: "thread" };
    if (location.questReturn === "chronicle" || outpost === null) return { type: "backFromQuest" };
    return {
      quest: { workspaceId: outpost.id, workspaceName: outpost.id === null ? null : outpost.name },
      type: "parent",
    };
  }
  if (location.isPermissionsOpen) return { isOpen: false, type: "permissions" };
  const { place } = location;
  if (place === "Channel" || menuPlaces.some((entry) => entry.place === place))
    return { place: "Chronicle", type: "place" };
  return null;
};

/** What choosing the Chronicle tab asks of the window: the other tabs choose through `tappedTabOf`. */
export const chronicleEvent: NavigationEvent = { place: "Chronicle", type: "place" };

/** The bar's height. */
export const barHeight = 64;
/** The gap between the bar and the window's bottom edge; a phone's home bar or gesture area gets the larger one. */
export const barBottomGap = { native: 24, web: 16 } as const;
/** The room between a conversation's composer and the bar floating beneath it. */
const barBreathing = 10;

/** How far a screen's foot must reach so its last row, or a composer, clears the bar, for a gap under the bar. */
export const barClearanceOf = (bottomGap: number) => barHeight + bottomGap + barBreathing;

/** A color with the opacity given, for the bar's translucent ground; a color that is not a six-digit hex is kept as it is. */
export const withOpacity = (color: string, opacity: number): string => {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return color;
  const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255);
  return `${color}${alpha.toString(16).padStart(2, "0")}`;
};
