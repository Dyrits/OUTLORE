import type { SettingsSectionId } from "../settings/settingsSections";
import type { Place } from "./placeCatalog";

/** What of the window's view says where the companions are, and what lies over them. */
export type CompanionsView = {
  readonly isPermissionsOpen: boolean;
  readonly openMission: string | null;
  readonly place: Place;
  readonly settingsSection: SettingsSectionId | null;
};

/**
 * Where a window must move the companions to once its width no longer fits where they are shown; null where it does, and
 * while a quest or Permissions is open over them, which moving would close.
 */
export const companionsMoveOf = (
  isWide: boolean,
  { isPermissionsOpen, openMission, place, settingsSection }: CompanionsView,
): "page" | "workshop" | null => {
  if (openMission !== null || isPermissionsOpen) return null;
  if (!isWide && place === "Companions") return "workshop";
  if (isWide && place === "Settings" && settingsSection === "companions") return "page";
  return null;
};
