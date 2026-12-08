import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered, tooltipOf } from "../../ui/pointer";
import { SettingsIcon } from "../../ui/settingsIcons";
import { PanelIcon } from "../topBar";
import { WorkshopMenu } from "./workshopMenu";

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
  readonly onToggleSidebar?: (() => void) | undefined;
  readonly side?: "left" | "right" | undefined;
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

/**
 * One flat bottom bar for the wide sidebar (task 26): sidebar toggle, Workshop gear (with menu for Workshop,
 * Chronicler, and Lore), the Realm Crests, the Archive button, and New Realm (+), all on one baseline with equal gaps.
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
  onToggleSidebar,
  side = "left",
}: BottomBarProps) {
  const { colors } = useTheme();
  const local = useBottomBarStyles();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const gearRef = useRef<ComponentRef<typeof View>>(null);

  return (
    <View>
      {isMenuOpen && (
        <WorkshopMenu
          hasChroniclerAttention={hasChroniclerAttention}
          onClose={() => setIsMenuOpen(false)}
          onOpenChronicler={onOpenChronicler}
          onOpenLore={onOpenLore}
          onOpenWorkshop={onOpenWorkshop}
          trigger={gearRef}
        />
      )}
      <View style={local.bar}>
        {onToggleSidebar !== undefined && (
          <Pressable
            {...tooltipOf("Toggle sidebar (⌘B)")}
            accessibilityLabel="Toggle sidebar"
            accessibilityRole="button"
            onPress={() => {
              setIsMenuOpen(false);
              onToggleSidebar();
            }}
            style={(state) => [local.button, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
          >
            <PanelIcon side={side} />
          </Pressable>
        )}
        <Pressable
          {...tooltipOf("Workshop menu")}
          accessibilityLabel={hasChroniclerAttention ? "Workshop menu, Chronicler needs you" : "Workshop menu"}
          accessibilityRole="button"
          aria-expanded={isMenuOpen}
          onPress={() => setIsMenuOpen((open) => !open)}
          ref={gearRef}
          style={(state) => [
            local.button,
            handCursor,
            (isWorkshopOpen || isMenuOpen) && { backgroundColor: colors.controlActive },
            !isWorkshopOpen && !isMenuOpen && isHovered(state) && { backgroundColor: colors.controlHover },
          ]}
        >
          <SettingsIcon name="gear" size={16} tint={colors.textSecondary} />
          {hasChroniclerAttention && <View style={local.dot} />}
        </Pressable>
        <View style={local.crests}>{crests}</View>
        <Pressable
          {...tooltipOf("Archive and history")}
          accessibilityLabel="Archive and history"
          accessibilityRole="button"
          onPress={() => {
            setIsMenuOpen(false);
            onOpenArchive();
          }}
          style={(state) => [local.button, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
        >
          <SettingsIcon name="hourglass" size={16} tint={colors.textSecondary} />
        </Pressable>
        {onAddRealm !== undefined && (
          <Pressable
            {...tooltipOf("New Realm")}
            accessibilityLabel="New Realm"
            accessibilityRole="button"
            onPress={() => {
              setIsMenuOpen(false);
              onAddRealm();
            }}
            style={(state) => [local.button, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
          >
            <Text style={local.addLabel}>+</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
