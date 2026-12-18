import type { InboxRow } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { agoOf } from "../foundation/formatting";
import type { Palette } from "../foundation/palettes";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { handCursor, isHovered } from "../ui/pointer";
import { type InboxTone, inboxLabelOf, inboxSubtitleOf, inboxToneOf } from "./inboxRules";
import { rowCurrentPropsOf } from "./panelList";

const toneColorsOf = (colors: Palette): Record<InboxTone, { mark: string; soft: string; text: string }> => ({
  accent: { mark: colors.accent, soft: colors.accentSoft, text: colors.accentText },
  danger: { mark: colors.danger, soft: colors.dangerSoft, text: colors.dangerText },
  warning: { mark: colors.warning, soft: colors.warningSoft, text: colors.warningText },
});

const useRowStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  age: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    minWidth: 32,
    textAlign: "right",
  },
  bar: { borderRadius: radii.pill, height: 26, width: 3 },
  body: { flex: 1, gap: 2, minWidth: 0 },
  dot: { borderRadius: radii.pill, height: 7, width: 7 },
  indicatorSlot: { alignItems: "center", justifyContent: "center", width: 10 },
  meta: { alignItems: "center", flexDirection: "row", flexShrink: 0, gap: 12 },
  pill: { borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowDivider: { borderTopColor: colors.border, borderTopWidth: 1 },
  subtitle: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600", lineHeight: 20 },
  unreadLabel: { fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
}));

/** One row of the Inbox: its urgency mark, what it is about, why it is there and how long ago. */
export function InboxRowView({
  isFirst,
  isSelected = false,
  now,
  onPress,
  outpostName,
  row,
}: {
  readonly isFirst: boolean;
  /** Whether the row's conversation is the one the mailbox preview shows. */
  readonly isSelected?: boolean;
  readonly now: number;
  readonly onPress: () => void;
  readonly outpostName: string;
  readonly row: InboxRow;
}) {
  const { colors } = useTheme();
  const local = useRowStyles();
  const label = inboxLabelOf(row);
  const subtitle = inboxSubtitleOf(row, outpostName);
  const tone = inboxToneOf(row.kind);
  const toneColors = toneColorsOf(colors)[tone];
  const isUnread = tone === "accent";
  return (
    <Pressable
      accessibilityLabel={`${row.title}, ${label}, ${subtitle}`}
      accessibilityRole="button"
      {...rowCurrentPropsOf(isSelected)}
      onPress={onPress}
      style={(state) => [
        local.row,
        !isFirst && local.rowDivider,
        handCursor,
        (state.pressed || isHovered(state)) && { backgroundColor: colors.controlHover },
        isSelected && { backgroundColor: colors.controlActive },
      ]}
    >
      <View style={local.indicatorSlot}>
        <View style={[isUnread ? local.dot : local.bar, { backgroundColor: toneColors.mark }]} />
      </View>
      <View style={local.body}>
        <Text numberOfLines={1} style={local.title}>
          {row.title}
        </Text>
        <Text numberOfLines={1} style={local.subtitle}>
          {subtitle}
        </Text>
      </View>
      <View style={local.meta}>
        {isUnread ? (
          <Text style={[local.unreadLabel, { color: toneColors.text }]}>{label}</Text>
        ) : (
          <View style={[local.pill, { backgroundColor: toneColors.soft }]}>
            <Text style={[local.pillText, { color: toneColors.text }]}>{label}</Text>
          </View>
        )}
        <Text style={local.age}>{agoOf(row.at, now)}</Text>
      </View>
    </Pressable>
  );
}
