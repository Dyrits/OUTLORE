import { useEffect } from "react";
import type { SettingsSectionId } from "../settings/settingsSections";
import { companionsMoveOf } from "./companionsPlaceRules";
import type { Place } from "./placeCatalog";

/** Keeps the companions where the window's width reaches them, as after a resize or a restored place (CHG-1090). */
export function useCompanionsPlace(
  isWide: boolean,
  place: Place,
  section: SettingsSectionId | null,
  isQuestOpen: boolean,
  navigation: { goTo: (place: Place) => void; setSettingsSection: (section: SettingsSectionId) => void },
) {
  const move = companionsMoveOf(isWide, place, section, isQuestOpen);
  useEffect(() => {
    if (move === "page") navigation.goTo("Companions");
    else if (move === "workshop") {
      navigation.goTo("Settings");
      navigation.setSettingsSection("companions");
    }
  }, [move, navigation]);
}
