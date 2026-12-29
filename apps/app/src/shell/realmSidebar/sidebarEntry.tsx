import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { rowTintsOf } from "../../foundation/rowTints";
import { fontSizes, makeThemedStyles } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { rowCurrentPropsOf } from "../panelList";

// The anatomy of the sidebar's own entries (audit P5), the ones outside its tree: the Inbox and the pages under it.
// Each is one button with no other inside it: a mark, a title, and a count.

/** What a count badge says: something waits on the owner, nothing does, or it only counts. */
export type CountTone = "empty" | "waiting";

type Props = {
  /** The row's accessible name: what the parts show, in the order they are read. */
  readonly label: string;
  readonly mark: ReactNode;
  readonly onPress: () => void;
  readonly title: string;
  readonly trailing?: ReactNode;
  /** Left out for an entry that is never announced as selected or not. */
  readonly isAnnouncedSelected?: boolean;
  readonly isSelected?: boolean;
  /** Whether pressing it does nothing for now, which it says. */
  readonly isDisabled?: boolean;
};

const useEntryStyles = makeThemedStyles((colors, { fonts, isCompact, radii }) => ({
  hovered: { backgroundColor: rowTintsOf(colors).hovered },
  line: {
    alignItems: "center",
    borderRadius: radii.lg,
    flexDirection: "row",
    gap: 10,
    minHeight: isCompact ? 30 : 36,
    paddingHorizontal: 10,
  },
  lineTitle: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.base },
  selected: { backgroundColor: rowTintsOf(colors).selected },
}));

/** One entry of the sidebar outside its tree: pressing it opens what it names. */
export function SidebarEntry({
  isAnnouncedSelected,
  isDisabled = false,
  isSelected = false,
  label,
  mark,
  onPress,
  title,
  trailing = null,
}: Props) {
  const local = useEntryStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      {...(isAnnouncedSelected === undefined ? {} : rowCurrentPropsOf(isAnnouncedSelected))}
      onPress={onPress}
      style={(state) => [local.line, handCursor, isHovered(state) && local.hovered, isSelected && local.selected]}
    >
      {mark}
      <Text numberOfLines={1} style={local.lineTitle}>
        {title}
      </Text>
      {trailing}
    </Pressable>
  );
}

const useBadgeStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  badge: {
    alignItems: "center",
    borderRadius: radii.pill,
    justifyContent: "center",
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  empty: { backgroundColor: colors.control },
  emptyText: { color: colors.textMuted },
  text: { fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  waiting: { backgroundColor: colors.warningSoft },
  waitingText: { color: colors.text },
}));

/** The count at an entry's end. `label` names it where the number alone would not say what it counts. */
export function CountBadge({
  count,
  label,
  tone,
}: {
  readonly count: number;
  readonly label?: string | undefined;
  readonly tone: CountTone;
}) {
  const local = useBadgeStyles();
  return (
    <View {...(label === undefined ? {} : { accessibilityLabel: label })} style={[local.badge, local[tone]]}>
      <Text style={[local.text, local[`${tone}Text`]]}>{count}</Text>
    </View>
  );
}
