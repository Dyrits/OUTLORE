import { type ComponentRef, type RefObject, useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { useEscapeDismissal } from "./useEscapeKey";

/** Props for the menu the dock's gear opens: the Workshop itself, then Lore and the Archive (D1). */
export type WorkshopMenuProps = {
  readonly onClose: () => void;
  /** Opens the Archive; its entry is left out while it is not given. */
  readonly onOpenArchive?: (() => void) | undefined;
  /** Opens Lore; its entry is left out while it is not given. */
  readonly onOpenLore?: (() => void) | undefined;
  readonly onOpenWorkshop: () => void;
  /** The control that opened the menu, which takes the focus back when Escape closes it. */
  readonly trigger: RefObject<{ readonly focus: () => void } | null>;
};

const useWorkshopMenuStyles = makeThemedStyles((colors) => ({
  item: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 8,
    minHeight: 30,
    paddingHorizontal: 10,
  },
  itemText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  panel: {
    backgroundColor: colors.canvas,
    borderColor: colors.edge,
    borderRadius: radii.lg,
    borderWidth: 1,
    bottom: 56,
    boxShadow: "0 10px 28px rgba(0, 0, 0, 0.2)",
    gap: 2,
    padding: 6,
    position: "absolute",
    right: 10,
    width: 220,
    // Above the header, whose usage popover may reach down this far.
    zIndex: 7,
  },
}));

/** The menu above the floating dock: the Workshop's own entry first, then Lore and the Archive, closed by Escape. */
export function WorkshopMenu({ onClose, onOpenArchive, onOpenLore, onOpenWorkshop, trigger }: WorkshopMenuProps) {
  const { colors } = useTheme();
  const local = useWorkshopMenuStyles();
  useEscapeDismissal(onClose, trigger);
  // A menu takes the focus as it opens, so the keys that opened it go on to choose from it.
  const firstEntry = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    firstEntry.current?.focus();
  }, []);
  const done = (action: () => void) => () => {
    action();
    onClose();
  };
  const entries = [
    { label: "Workshop", onPress: onOpenWorkshop },
    ...(onOpenLore === undefined ? [] : [{ label: "Lore", onPress: onOpenLore }]),
    ...(onOpenArchive === undefined ? [] : [{ label: "Archive", onPress: onOpenArchive }]),
  ];
  return (
    <View accessibilityLabel="Workshop menu" accessibilityRole="menu" style={local.panel}>
      {entries.map((entry, index) => (
        <Pressable
          accessibilityLabel={entry.label}
          accessibilityRole="menuitem"
          key={entry.label}
          onPress={done(entry.onPress)}
          ref={index === 0 ? firstEntry : null}
          style={(state) => [local.item, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
        >
          <Text numberOfLines={1} style={local.itemText}>
            {entry.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
