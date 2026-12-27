import type { MissionState, ThreadState } from "@outlore/contracts";
import type { SettingsIconName } from "../../ui/settingsIcons";
import type { QuickOpenActionId } from "./quickOpenActions";
import type { QuickOpenEntry } from "./quickOpenEntries";

/** What stands before a row's title: the mark of its state, or the drawing of what kind of thing it opens. */
export type QuickOpenMark = { readonly state: MissionState | ThreadState } | { readonly icon: SettingsIconName };

const actionIcons = {
  "new-outpost-quest": "folder",
  "new-quest": "plus",
  "open-archive": "archive",
  "open-chronicle": "inbox",
  "open-lore": "book",
  "open-workshop": "gear",
} as const satisfies Record<QuickOpenActionId, SettingsIconName>;

const kindIcons = {
  Errand: "layers",
  OtherHostRealm: "layers",
  Outpost: "folder",
  Quest: "layers",
} as const satisfies Record<Exclude<QuickOpenEntry["_tag"], "Action">, SettingsIconName>;

/** The mark of one Quick open row. */
export const quickOpenMarkOf = (entry: QuickOpenEntry): QuickOpenMark => {
  if (entry._tag === "Action") return { icon: actionIcons[entry.actionId] };
  return entry.state === undefined ? { icon: kindIcons[entry._tag] } : { state: entry.state };
};
