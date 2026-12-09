import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { SettingsIcon } from "../../ui/settingsIcons";

/** Props for the wide sidebar's Inbox row (task 26). */
export type InboxRowProps = {
  readonly count: number;
  readonly isSelected?: boolean | undefined;
  readonly onPress: () => void;
};

const useInboxRowStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  badge: {
    alignItems: "center",
    backgroundColor: colors.warningSoft,
    borderRadius: radii.pill,
    justifyContent: "center",
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeEmpty: { backgroundColor: colors.control },
  badgeText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  badgeTextEmpty: { color: colors.textMuted },
  label: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
  row: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 8,
    minHeight: 32,
    paddingHorizontal: 8,
  },
}));

/** The wide sidebar's Inbox entry, showing how many items currently wait on the owner. */
export function InboxRow({ count, isSelected = false, onPress }: InboxRowProps) {
  const { colors } = useTheme();
  const local = useInboxRowStyles();
  const accessibilityLabel = count > 0 ? `Inbox, ${count} waiting` : "Inbox";
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={(state) => [
        local.row,
        handCursor,
        isSelected && { backgroundColor: colors.controlActive },
        !isSelected && isHovered(state) && { backgroundColor: colors.controlHover },
      ]}
    >
      <SettingsIcon name="scroll" size={14} tint={colors.textSecondary} />
      <Text numberOfLines={1} style={local.label}>
        Inbox
      </Text>
      <View style={[local.badge, count === 0 && local.badgeEmpty]}>
        <Text style={[local.badgeText, count === 0 && local.badgeTextEmpty]}>{count}</Text>
      </View>
    </Pressable>
  );
}
