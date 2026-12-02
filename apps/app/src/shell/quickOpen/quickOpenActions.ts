/** The built-in actions offered by Quick open. */
export type QuickOpenActionId =
  | "new-quest"
  | "new-outpost-quest"
  | "open-chronicle"
  | "open-archive"
  | "open-lore"
  | "open-workshop";

/** One built-in action with its label; its shortcut hint is worked out for the platform where it is shown. */
export type QuickOpenActionDefinition = {
  readonly id: QuickOpenActionId;
  readonly label: string;
};

// "Reopen the last closed pane" is left out until the panes are an Arrangement the app closes and remembers panes in (CHG-0891).
/** The Quick open actions in display order. */
export const quickOpenActions: readonly QuickOpenActionDefinition[] = [
  { id: "new-quest", label: "New quest" },
  { id: "new-outpost-quest", label: "New quest in an Outpost" },
  { id: "open-chronicle", label: "Open the Chronicle" },
  { id: "open-archive", label: "Open the Archive" },
  { id: "open-lore", label: "Open Lore" },
  { id: "open-workshop", label: "Open the Workshop" },
];
