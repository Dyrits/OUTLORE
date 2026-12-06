/** The places the sidebar leads to; a quest is opened from its own row instead, an outpost's quests from its channel. */
export type Place =
  | "Home"
  | "Chronicle"
  | "Chronicler"
  | "Inbox"
  | "Channel"
  | "Lore"
  | "Archived"
  | "Reserves"
  | "Settings";

type Entry = { label: string; note: string; place: Place };

/** The places the footer menu opens, in order (CHG-0449). A Ritual is one of its outpost's things, not a place (CHG-0616). */
export const menuPlaces: ReadonlyArray<Entry> = [
  { label: "Lore", note: "What quests remember", place: "Lore" },
  { label: "Archive", note: "Archived quests", place: "Archived" },
  { label: "Reserves", note: "Usage and budgets", place: "Reserves" },
  { label: "Settings", note: "Accounts, Companions, and looks", place: "Settings" },
];

/** Names used in Chronicler context, including destinations outside the menu. */
export const screenNames: Record<Place, string> = {
  Archived: "Archive",
  Channel: "Channel",
  Chronicle: "Chronicle",
  Chronicler: "Chronicler",
  Home: "Home",
  Inbox: "Inbox",
  Lore: "Lore",
  Reserves: "Reserves",
  Settings: "Settings",
};

/** Destinations safe to resume without a quest or outpost selection. */
export const resumablePlaces: readonly Place[] = ["Archived", "Chronicler", "Inbox", "Lore", "Reserves", "Settings"];
