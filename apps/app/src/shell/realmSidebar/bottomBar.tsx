import type { ReactNode } from "react";
import { View } from "react-native";
import { makeThemedStyles, useTheme } from "../../foundation/theme";
import { SettingsIcon } from "../../ui/settingsIcons";
import { SidebarEntry } from "./sidebarEntry";

/** Props for the wide sidebar's foot (task 26). */
export type BottomBarProps = {
  /** The Realm in use, which opens the others (`CrestSwitcher`). */
  readonly realm: ReactNode;
  readonly isWorkshopOpen?: boolean | undefined;
  readonly onOpenWorkshop: () => void;
};

const useBottomBarStyles = makeThemedStyles(() => ({
  bar: { gap: 1, paddingHorizontal: 8, paddingVertical: 8 },
}));

/**
 * The wide sidebar's foot, two rows as the ones above: the Workshop, then the Realm in use. The sidebar's toggle is not
 * here: a docked sidebar has the handle on its edge, and otherwise the top bar holds it.
 */
export function BottomBar({ realm, isWorkshopOpen = false, onOpenWorkshop }: BottomBarProps) {
  const { colors } = useTheme();
  const local = useBottomBarStyles();
  return (
    <View style={local.bar}>
      <SidebarEntry
        isAnnouncedSelected={isWorkshopOpen}
        isSelected={isWorkshopOpen}
        label="Workshop"
        mark={<SettingsIcon name="gear" size={18} tint={colors.textSecondary} />}
        onPress={onOpenWorkshop}
        title="Workshop"
      />
      {realm}
    </View>
  );
}
