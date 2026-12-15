import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered, tooltipOf } from "../../ui/pointer";
import { SettingsIcon, type SettingsIconName } from "../../ui/settingsIcons";

/** Props for the wide sidebar's flat bottom bar (task 26). */
export type BottomBarProps = {
  /** The flat Realm Crest switcher (`CrestSwitcher` with Icons or Dots, no nested pill). */
  readonly crests: ReactNode;
  readonly hasChroniclerAttention?: boolean | undefined;
  readonly isWorkshopOpen?: boolean | undefined;
  readonly onAddRealm?: (() => void) | undefined;
  readonly onOpenArchive: () => void;
  readonly onOpenChronicler: () => void;
  readonly onOpenLore: () => void;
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
  dot: {
    backgroundColor: colors.warning,
    borderRadius: radii.pill,
    height: 6,
    position: "absolute",
    right: 4,
    top: 4,
    width: 6,
  },
}));

/** One icon button of the bar: its own mark, a fill while its page is open, and the dot of what needs the owner. */
function BarButton({
  hasDot = false,
  icon,
  isActive = false,
  label,
  onPress,
}: {
  hasDot?: boolean;
  icon: SettingsIconName;
  isActive?: boolean;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const local = useBottomBarStyles();
  return (
    <Pressable
      {...tooltipOf(label)}
      accessibilityLabel={hasDot ? `${label}, needs you` : label}
      accessibilityRole="button"
      onPress={onPress}
      style={(state) => [
        local.button,
        handCursor,
        isActive && { backgroundColor: colors.controlActive },
        !isActive && isHovered(state) && { backgroundColor: colors.controlHover },
      ]}
    >
      <SettingsIcon name={icon} size={16} tint={colors.textSecondary} />
      {hasDot && <View style={local.dot} />}
    </Pressable>
  );
}

/**
 * One flat bottom bar for the wide sidebar (task 26): the Workshop, Chronicler and Lore, each with an icon of its own,
 * the Realm Crests, the Archive button, and New Realm (+), all on one baseline with equal gaps. The sidebar's toggle
 * stands once, at the window's top left.
 */
export function BottomBar({
  crests,
  hasChroniclerAttention = false,
  isWorkshopOpen = false,
  onAddRealm,
  onOpenArchive,
  onOpenChronicler,
  onOpenLore,
  onOpenWorkshop,
}: BottomBarProps) {
  const { colors } = useTheme();
  const local = useBottomBarStyles();
  return (
    <View style={local.bar}>
      <BarButton icon="gear" isActive={isWorkshopOpen} label="Workshop" onPress={onOpenWorkshop} />
      <BarButton hasDot={hasChroniclerAttention} icon="quill" label="Chronicler" onPress={onOpenChronicler} />
      <BarButton icon="gem" label="Lore" onPress={onOpenLore} />
      <View style={local.crests}>{crests}</View>
      <BarButton icon="hourglass" label="Archive and history" onPress={onOpenArchive} />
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
