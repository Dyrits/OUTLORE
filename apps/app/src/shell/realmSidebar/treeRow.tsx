import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { rowTintsOf } from "../../foundation/rowTints";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { foldLabelOf, foldMarkOf, type TreeDensity, treeMetricsOf } from "./treeRowRules";

// The anatomy of a row of the sidebar's tree (audit P5). The web draws every button role as a button element, which may
// hold no other, so the row's own button, its fold button and its menu button stand side by side inside the row.

/** A row's fold place: what it folds, whether that is open, and what pressing it does. */
export type TreeFold = {
  readonly isOpen: boolean;
  /** What the fold names, after "Expand" or "Collapse". */
  readonly name: string;
  /** Null keeps the place empty, so that the marks of the rows stay aligned. */
  readonly onToggle: (() => void) | null;
};

/** A row's menu button: whether its menu is open, what it is called, and what pressing it does. */
export type TreeMenuButton = {
  readonly isOpen: boolean;
  readonly label: string;
  readonly onToggle: () => void;
};

type Props = {
  readonly density: TreeDensity;
  /** Null for a row with no fold place at all. */
  readonly fold?: TreeFold | null;
  readonly isSelected?: boolean;
  readonly label: string;
  /** The mark before the title, such as a state dot. */
  readonly mark?: ReactNode;
  readonly menu?: TreeMenuButton | null;
  readonly onPress: () => void;
  readonly title: string;
  /** What follows the title, such as a pin mark. */
  readonly trailing?: ReactNode;
};

const useRowStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  foldPlace: { alignItems: "center", borderRadius: radii.sm, justifyContent: "center" },
  hovered: { backgroundColor: rowTintsOf(colors).hovered },
  main: { alignItems: "center", flex: 1, flexDirection: "row", gap: 6, minWidth: 0, paddingVertical: 4 },
  mark: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  menuButton: { alignItems: "center", borderRadius: radii.sm, height: 22, justifyContent: "center", width: 22 },
  row: { alignItems: "center", borderRadius: radii.lg, flexDirection: "row" },
  selected: { backgroundColor: rowTintsOf(colors).selected },
  title: { flex: 1, fontFamily: fonts.sans },
}));

/** One row of the sidebar's tree: pressing it opens what it names, its fold stands at the start and its menu at the end. */
export function TreeRow({
  density,
  fold = null,
  isSelected = false,
  label,
  mark = null,
  menu = null,
  onPress,
  title,
  trailing = null,
}: Props) {
  const { colors, style } = useTheme();
  const local = useRowStyles();
  const metrics = treeMetricsOf(density, style.isCompact);
  const frame = [
    local.row,
    { gap: metrics.gap, minHeight: metrics.minHeight, paddingHorizontal: metrics.paddingHorizontal },
  ];
  const titleStyle = [
    local.title,
    {
      // The secondary color falls under its contrast floor on the chosen row's fill.
      color: isSelected ? colors.text : colors[metrics.titleColor],
      fontSize: Math.round(fontSizes[metrics.titleSize] * style.textScale),
    },
  ];
  const body = (
    <>
      {mark}
      <Text numberOfLines={1} style={titleStyle}>
        {title}
      </Text>
      {trailing}
    </>
  );

  // A row with no fold place and no menu has no other button to stand beside, so the row itself is the button.
  if (fold === null && menu === null) {
    return (
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        style={(state) => [frame, handCursor, isSelected && local.selected, isHovered(state) && local.hovered]}
      >
        {body}
      </Pressable>
    );
  }

  const foldFrame = [local.foldPlace, metrics.foldSize];
  return (
    <View style={[frame, isSelected && local.selected]}>
      {fold === null ? null : fold.onToggle === null ? (
        <View style={foldFrame} />
      ) : (
        <Pressable
          accessibilityLabel={foldLabelOf(fold.isOpen, fold.name)}
          accessibilityRole="button"
          aria-expanded={fold.isOpen}
          onPress={fold.onToggle}
          style={(state) => [foldFrame, handCursor, isHovered(state) && local.hovered]}
        >
          <Text style={local.mark}>{foldMarkOf(fold.isOpen)}</Text>
        </Pressable>
      )}
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        style={(state) => [local.main, handCursor, isHovered(state) && { opacity: 0.85 }]}
      >
        {body}
      </Pressable>
      {menu === null ? null : (
        <Pressable
          accessibilityLabel={menu.label}
          accessibilityRole="button"
          aria-expanded={menu.isOpen}
          onPress={menu.onToggle}
          style={(state) => [local.menuButton, handCursor, isHovered(state) && local.hovered]}
        >
          <Text style={local.mark}>⋯</Text>
        </Pressable>
      )}
    </View>
  );
}
