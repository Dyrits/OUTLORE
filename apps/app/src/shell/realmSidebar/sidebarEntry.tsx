import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { rowCurrentPropsOf } from "../panelList";

// The anatomy of the sidebar's own entries (audit P5), the ones outside its tree: the Inbox line and the activity
// cards. Each is one button with no other inside it: a mark, a title with what says more about it, and a count.

/** A line is the quiet one-line entry; a card stands out from the sidebar and may carry a second line. */
export type SidebarEntryShape = "card" | "line";

/** What a count badge says: something waits on the owner, nothing does, or it only counts. */
export type CountTone = "empty" | "quiet" | "waiting";

type Props = {
  /** The row's accessible name: what the parts show, in the order they are read. */
  readonly label: string;
  readonly mark: ReactNode;
  readonly meta?: string | null;
  readonly onPress: () => void;
  readonly shape: SidebarEntryShape;
  readonly title: string;
  readonly trailing?: ReactNode;
  /** A card that waits on the owner carries the amber tint. */
  readonly isHot?: boolean;
  /** Left out for an entry that is never announced as selected or not. */
  readonly isAnnouncedSelected?: boolean;
  readonly isSelected?: boolean;
};

const useEntryStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  body: { flex: 1, gap: 1, minWidth: 0 },
  card: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderRadius: radii.xl,
    flexDirection: "row",
    gap: 8,
    marginHorizontal: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  cardHot: { backgroundColor: colors.warningSoft },
  cardTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "500" },
  cardTitleSelected: { fontWeight: "600" },
  hovered: { backgroundColor: colors.controlHover },
  line: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 8,
    minHeight: 32,
    paddingHorizontal: 8,
  },
  lineTitle: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
  meta: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  selected: { backgroundColor: colors.controlActive },
}));

/** One entry of the sidebar outside its tree: pressing it opens what it names. */
export function SidebarEntry({
  isAnnouncedSelected,
  isHot = false,
  isSelected = false,
  label,
  mark,
  meta = null,
  onPress,
  shape,
  title,
  trailing = null,
}: Props) {
  const local = useEntryStyles();
  const isCard = shape === "card";
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      {...(isAnnouncedSelected === undefined ? {} : rowCurrentPropsOf(isAnnouncedSelected))}
      onPress={onPress}
      style={(state) => [
        isCard ? local.card : local.line,
        isHot && local.cardHot,
        handCursor,
        isHovered(state) && local.hovered,
        isSelected && local.selected,
      ]}
    >
      {mark}
      {isCard ? (
        <View style={local.body}>
          <Text numberOfLines={1} style={[local.cardTitle, isSelected && local.cardTitleSelected]}>
            {title}
          </Text>
          {meta === null ? null : (
            <Text numberOfLines={1} style={local.meta}>
              {meta}
            </Text>
          )}
        </View>
      ) : (
        <Text numberOfLines={1} style={local.lineTitle}>
          {title}
        </Text>
      )}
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
  quiet: { backgroundColor: colors.controlActive },
  quietText: { color: colors.textSecondary },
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
