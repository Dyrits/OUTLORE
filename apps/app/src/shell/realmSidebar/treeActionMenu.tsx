import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { useMenuKeys } from "../../ui/useMenuKeys";
import { useFocusReturn } from "./useFocusReturn";

/** One item in a sidebar tree inline menu. */
export type TreeActionItem = {
  readonly accessibilityLabel: string;
  readonly key: string;
  readonly label: string;
  readonly onPress: () => void;
};

type Props = {
  readonly accessibilityLabel: string;
  readonly items: ReadonlyArray<TreeActionItem>;
  readonly title?: string | undefined;
};

const useMenuStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  item: { borderRadius: radii.sm, paddingHorizontal: 8, paddingVertical: 4 },
  itemText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  menu: {
    backgroundColor: colors.canvas,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 2,
    marginLeft: 20,
    marginTop: 2,
    padding: 4,
  },
  title: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
}));

/** Shared inline action menu for Outpost headings and quest rows in the Outposts tree. */
export function TreeActionMenu({ accessibilityLabel, items, title }: Props) {
  const { colors } = useTheme();
  const styles = useMenuStyles();
  // Declared before the menu's keys, so it notes the control that opened the menu before the focus moves in.
  const { frameRef, returnFocus } = useFocusReturn(accessibilityLabel);
  const entryRef = useMenuKeys();
  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityRole="menu" ref={frameRef} style={styles.menu}>
      {title !== undefined && <Text style={styles.title}>{title}</Text>}
      {items.map((item, index) => (
        <Pressable
          accessibilityLabel={item.accessibilityLabel}
          accessibilityRole="menuitem"
          key={item.key}
          onPress={() => {
            // The chosen entry leaves with the menu, which would drop the focus to the page.
            returnFocus();
            item.onPress();
          }}
          ref={entryRef(index)}
          style={(state) => [styles.item, handCursor, isHovered(state) && { backgroundColor: colors.controlHover }]}
        >
          <Text numberOfLines={1} style={styles.itemText}>
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
