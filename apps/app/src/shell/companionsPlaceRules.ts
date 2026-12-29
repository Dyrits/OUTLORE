import type { SettingsSectionId } from "../settings/settingsSections";
import type { Place } from "./placeCatalog";

/**
 * Where a window must move the companions to once its width no longer fits where they are shown; null where it does, and
 * while a quest is open over them, which moving would close.
 */
export const companionsMoveOf = (
  isWide: boolean,
  place: Place,
  section: SettingsSectionId | null,
  isQuestOpen: boolean,
): "page" | "workshop" | null => {
  if (isQuestOpen) return null;
  if (!isWide && place === "Companions") return "workshop";
  if (isWide && place === "Settings" && section === "companions") return "page";
  return null;
};
