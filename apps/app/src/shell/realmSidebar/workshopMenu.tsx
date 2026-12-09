import { type ComponentRef, type RefObject, useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { useEscapeDismissal } from "./useEscapeKey";

/** Props for the menu the dock's gear opens: the Workshop itself, Chronicler, Lore, and optionally the Archive. */
export type WorkshopMenuProps = {
  /** Whether the host's global Chronicler thread has an open question waiting on the owner. */
  readonly hasChroniclerAttention?: boolean | undefined;
  readonly onClose: () => void;
  /** Opens the Archive; its entry is left out while it is not given. */
  readonly onOpenArchive?: (() => void) | undefined;
  /** Opens the host's global Chronicler conversation; left out while not given. */
  readonly onOpenChronicler?: (() => void) | undefined;
  /** Opens Lore; its entry is left out while it is not given. */
  readonly onOpenLore?: (() => void) | undefined;
  readonly onOpenWorkshop: () => void;
  /** The control that opened the menu, which takes the focus back when Escape closes it. */
  readonly trigger: RefObject<{ readonly focus: () => void } | null>;
};

const useWorkshopMenuStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  dot: {
    backgroundColor: colors.warning,
    borderRadius: radii.pill,
    height: 7,
    marginLeft: "auto",
    width: 7,
  },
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

/** The menu above the bottom bar: the Workshop's own entry first, then Chronicler, Lore and optionally Archive, closed by Escape. */
export function WorkshopMenu({
  hasChroniclerAttention,
  onClose,
  onOpenArchive,
  onOpenChronicler,
  onOpenLore,
  onOpenWorkshop,
  trigger,
}: WorkshopMenuProps) {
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
    { hasDot: false, label: "Workshop", onPress: onOpenWorkshop },
    ...(onOpenChronicler === undefined
      ? []
      : [{ hasDot: hasChroniclerAttention === true, label: "Chronicler", onPress: onOpenChronicler }]),
    ...(onOpenLore === undefined ? [] : [{ hasDot: false, label: "Lore", onPress: onOpenLore }]),
    ...(onOpenArchive === undefined ? [] : [{ hasDot: false, label: "Archive", onPress: onOpenArchive }]),
  ];
  return (
    <View accessibilityLabel="Workshop menu" accessibilityRole="menu" style={local.panel}>
      {entries.map((entry, index) => (
        <Pressable
          accessibilityLabel={entry.hasDot ? `${entry.label}, needs you` : entry.label}
          accessibilityRole="menuitem"
          key={entry.label}
          onPress={done(entry.onPress)}
          ref={index === 0 ? firstEntry : null}
          style={(state) => [local.item, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
        >
          <Text numberOfLines={1} style={local.itemText}>
            {entry.label}
          </Text>
          {entry.hasDot && <View style={local.dot} />}
        </Pressable>
      ))}
    </View>
  );
}
