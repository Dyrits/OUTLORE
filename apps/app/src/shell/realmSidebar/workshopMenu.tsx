import { Pressable, Text, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { useEscapeKey } from "./useEscapeKey";

/** Props for the menu the dock's gear opens: the Workshop itself, then Lore and the Archive (D1). */
export type WorkshopMenuProps = {
  readonly onClose: () => void;
  readonly onOpenArchive: () => void;
  readonly onOpenLore: () => void;
  readonly onOpenWorkshop: () => void;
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
    zIndex: 6,
  },
}));

/** The menu above the floating dock: the Workshop's own entry first, then Lore and the Archive, closed by Escape. */
export function WorkshopMenu({ onClose, onOpenArchive, onOpenLore, onOpenWorkshop }: WorkshopMenuProps) {
  const { colors } = useTheme();
  const local = useWorkshopMenuStyles();
  useEscapeKey(true, onClose);
  const done = (action: () => void) => () => {
    action();
    onClose();
  };
  const entries = [
    { label: "Workshop", onPress: onOpenWorkshop },
    { label: "Lore", onPress: onOpenLore },
    { label: "Archive", onPress: onOpenArchive },
  ];
  return (
    <View accessibilityLabel="Workshop menu" style={local.panel}>
      {entries.map((entry) => (
        <Pressable
          accessibilityLabel={entry.label}
          accessibilityRole="menuitem"
          key={entry.label}
          onPress={done(entry.onPress)}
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
