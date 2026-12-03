/** The built-in actions offered by Quick open. */
export type QuickOpenActionId =
  | "new-quest"
  | "new-outpost-quest"
  | "reopen-pane"
  | "open-chronicle"
  | "open-archive"
  | "open-lore"
  | "open-workshop";

/** One built-in action with its label; its shortcut hint is worked out for the platform where it is shown. */
export type QuickOpenActionDefinition = {
  readonly id: QuickOpenActionId;
  readonly label: string;
};

/** The action that brings back the open quest's last closed pane, offered only where it has one. */
export const reopenPaneAction: QuickOpenActionDefinition = { id: "reopen-pane", label: "Reopen the last closed pane" };

/** The Quick open actions that are always offered, in display order. */
export const quickOpenActions: readonly QuickOpenActionDefinition[] = [
  { id: "new-quest", label: "New quest" },
  { id: "new-outpost-quest", label: "New quest in an Outpost" },
  { id: "open-chronicle", label: "Open the Chronicle" },
  { id: "open-archive", label: "Open the Archive" },
  { id: "open-lore", label: "Open Lore" },
  { id: "open-workshop", label: "Open the Workshop" },
];
