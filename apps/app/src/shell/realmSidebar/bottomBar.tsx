import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered, tooltipOf } from "../../ui/pointer";
import { SettingsIcon } from "../../ui/settingsIcons";

/** Props for the wide sidebar's flat bottom bar (task 26). */
export type BottomBarProps = {
  /** The flat Realm Crest switcher (`CrestSwitcher` with Icons or Dots, no nested pill). */
  readonly crests: ReactNode;
  readonly isWorkshopOpen?: boolean | undefined;
  readonly onAddRealm?: (() => void) | undefined;
  readonly onOpenWorkshop: () => void;
};

const barControlSize = 32;

const useBottomBarStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  addLabel: {
    color: colors.textSecondary,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "600",
    lineHeight: 16,
  },
  bar: {
    alignItems: "center",
    borderColor: colors.edge,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  button: {
    alignItems: "center",
    borderRadius: radii.md,
    height: barControlSize,
    justifyContent: "center",
    width: barControlSize,
  },
  crests: { alignItems: "center", flex: 1, flexDirection: "row", minWidth: 0 },
  workshop: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 8,
    height: barControlSize,
    paddingHorizontal: 8,
  },
  workshopLabel: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
}));

/**
 * One flat bottom bar for the wide sidebar (task 26): the Workshop by name, the Realm Crests, and New Realm (+). The
 * sidebar's toggle is not here: a docked sidebar has the handle on its edge, and otherwise the top bar holds it.
 */
export function BottomBar({ crests, isWorkshopOpen = false, onAddRealm, onOpenWorkshop }: BottomBarProps) {
  const { colors } = useTheme();
  const local = useBottomBarStyles();
  return (
    <View style={local.bar}>
      <Pressable
        accessibilityLabel="Workshop"
        accessibilityRole="button"
        onPress={onOpenWorkshop}
        style={(state) => [
          local.workshop,
          handCursor,
          isWorkshopOpen && { backgroundColor: colors.controlActive },
          !isWorkshopOpen && isHovered(state) && { backgroundColor: colors.controlHover },
        ]}
      >
        <SettingsIcon name="gear" size={15} tint={colors.textSecondary} />
        <Text style={local.workshopLabel}>Workshop</Text>
      </Pressable>
      <View style={local.crests}>{crests}</View>
      {onAddRealm !== undefined && (
        <Pressable
          {...tooltipOf("New Realm")}
          accessibilityLabel="New Realm"
          accessibilityRole="button"
          onPress={onAddRealm}
          style={(state) => [local.button, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
        >
          <Text style={local.addLabel}>+</Text>
        </Pressable>
      )}
    </View>
  );
}
