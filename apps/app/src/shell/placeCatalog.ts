/**
 * The places the window can show; a quest is opened from its own row instead. Outposts, Quests and More are the lists
 * behind the phone's tabs, which a wide window has no use for.
 */
export type Place =
  | "Home"
  | "Chronicle"
  | "Inbox"
  | "Channel"
  | "Outposts"
  | "Quests"
  | "More"
  | "Lore"
  | "Companions"
  | "Archived"
  | "Reserves"
  | "Settings";

const phoneListPlaces: ReadonlySet<Place> = new Set(["Outposts", "Quests", "More"]);

/** Whether the place is one of the phone's lists, which a wide window shows as Home. */
export const isPhoneListPlace = (place: Place): boolean => phoneListPlaces.has(place);

type Entry = { label: string; place: Place };

/** The places that are a page of their own, in order (CHG-0449). A Ritual is one of its outpost's things, not a place (CHG-0616). */
export const menuPlaces: ReadonlyArray<Entry> = [
  { label: "Lore", place: "Lore" },
  { label: "Archive", place: "Archived" },
  { label: "Reserves", place: "Reserves" },
  { label: "Settings", place: "Settings" },
];

/** Names used in Chronicler context, including destinations outside the menu. */
export const screenNames: Record<Place, string> = {
  Archived: "Archive",
  Channel: "Channel",
  Chronicle: "Chronicle",
  Companions: "Companions",
  Home: "Home",
  Inbox: "Inbox",
  Lore: "Lore",
  More: "More",
  Outposts: "Outposts",
  Quests: "Quests",
  Reserves: "Reserves",
  Settings: "Settings",
};

/** Destinations safe to resume without a quest or outpost selection. */
export const resumablePlaces: readonly Place[] = ["Archived", "Companions", "Inbox", "Lore", "Reserves", "Settings"];

/** A place the wide sidebar leads to by name, under Search. */
export type SidebarPage = Extract<Place, "Archived" | "Companions" | "Inbox" | "Lore" | "Reserves">;

const sidebarPages: ReadonlySet<Place> = new Set<SidebarPage>(["Archived", "Companions", "Inbox", "Lore", "Reserves"]);

const isSidebarPage = (place: Place): place is SidebarPage => sidebarPages.has(place);

/** The sidebar row that stands for the place on show, or null when no row names it. */
export const sidebarPageOf = (place: Place): SidebarPage | null => (isSidebarPage(place) ? place : null);
