import type { InboxRow } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { shortAgoOf } from "../foundation/formatting";
import type { Palette } from "../foundation/palettes";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { handCursor, isHovered } from "../ui/pointer";
import { StateMark } from "../ui/stateMarks";
import { inboxMarkOf, inboxPreviewLineOf } from "./inboxRowRules";
import { type InboxTone, inboxLabelOf, inboxSubtitleOf, inboxToneOf } from "./inboxRules";
import { rowCurrentPropsOf } from "./panelList";

const toneTextOf = (colors: Palette): Record<InboxTone, string> => ({
  accent: colors.textSecondary,
  danger: colors.dangerText,
  warning: colors.warningText,
});

const useRowStyles = makeThemedStyles((colors, { fonts, isCompact, radii }) => ({
  age: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs, textAlign: "right" },
  body: { flex: 1, gap: 2, minWidth: 0 },
  count: { backgroundColor: colors.accentSoft, borderRadius: radii.pill, paddingHorizontal: 7, paddingVertical: 1 },
  countSelected: { backgroundColor: colors.canvas },
  countText: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  dot: { backgroundColor: colors.accent, borderRadius: radii.pill, height: 8, width: 8 },
  markSlot: { alignItems: "center", height: 20, justifyContent: "center", width: 12 },
  meta: { alignItems: "flex-end", flexShrink: 0, gap: 4, minWidth: 28 },
  place: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  preview: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md, lineHeight: 18 },
  row: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: isCompact ? 8 : 12,
  },
  rowDivider: { borderTopColor: colors.border, borderTopWidth: 1 },
  rowSelected: { backgroundColor: colors.accentSoft, borderRadius: radii.md },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600", lineHeight: 20 },
}));

/**
 * One row of the Inbox: the mark of why it is there, what it is about, what it asks or says (or why it waits, when it has
 * no words) and how long ago. A compact row leaves out where it comes from.
 */
export function InboxRowView({
  isCompact = false,
  isFirst,
  isSelected = false,
  now,
  onPress,
  outpostName,
  row,
}: {
  readonly isCompact?: boolean;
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
  const preview = inboxPreviewLineOf(row);
  const tone = inboxToneOf(row.kind);
  const mark = inboxMarkOf(row.kind);
  return (
    <Pressable
      accessibilityLabel={[row.title, label, subtitle, ...(preview === null ? [] : [preview])].join(", ")}
      accessibilityRole="button"
      {...rowCurrentPropsOf(isSelected)}
      onPress={onPress}
      style={(state) => [
        local.row,
        !isFirst && local.rowDivider,
        handCursor,
        (state.pressed || isHovered(state)) && { backgroundColor: colors.controlHover },
        isSelected && local.rowSelected,
      ]}
    >
      <View style={local.markSlot}>{mark === "unread" ? <View style={local.dot} /> : <StateMark state={mark} />}</View>
      <View style={local.body}>
        <Text numberOfLines={1} style={local.title}>
          {row.title}
        </Text>
        <Text numberOfLines={1} style={[local.preview, preview === null && { color: toneTextOf(colors)[tone] }]}>
          {preview ?? label}
        </Text>
        {!isCompact && (
          <Text numberOfLines={1} style={local.place}>
            {subtitle}
          </Text>
        )}
      </View>
      <View style={local.meta}>
        <Text style={local.age}>{shortAgoOf(row.at, now)}</Text>
        {row.kind === "Unread" && row.count > 1 && preview !== null && (
          <View style={[local.count, isSelected && local.countSelected]}>
            <Text style={local.countText}>{row.count}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}
