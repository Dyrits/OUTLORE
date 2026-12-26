import type { HarnessName } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { ProviderMark } from "../ui/providerMarks";
import { RowChevron, RowIcon, type RowIconName } from "../ui/rowIcons";
import { usePanelStyles } from "./panelStyles";

/** A labelled group of rows in a rounded card, as in the quest's side panel; the rows are set apart by thin rules. */
export function Group({ children, label }: { children: ReactNode; label: string }) {
  const frame = usePanelStyles();
  const local = useLocalStyles();
  return (
    <View style={frame.group}>
      <Text accessibilityRole="header" style={frame.groupLabel}>
        {label}
      </Text>
      <View style={frame.card}>
        <View style={local.cardRows}>{children}</View>
      </View>
    </View>
  );
}

/** One row of a group: an icon, its name, a short value, and a chevron when pressing it opens something. */
export function Row({
  icon,
  label,
  mark,
  onPress,
  value,
}: {
  icon?: RowIconName;
  label: string;
  /** A harness whose logo stands before the value. */
  mark?: HarnessName;
  onPress?: () => void;
  value?: string;
}) {
  const { colors } = useTheme();
  const frame = usePanelStyles();
  const local = useLocalStyles();
  const content = (
    <>
      {icon !== undefined && <RowIcon name={icon} tint={colors.textSecondary} />}
      <Text numberOfLines={1} style={local.rowLabel}>
        {label}
      </Text>
      {mark !== undefined && <ProviderMark harness={mark} size={14} />}
      {value !== undefined && (
        <Text numberOfLines={1} style={local.rowValue}>
          {value}
        </Text>
      )}
      {onPress !== undefined && <RowChevron tint={colors.textMuted} />}
    </>
  );
  return onPress === undefined ? (
    <View style={local.row}>{content}</View>
  ) : (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.row, pressed && frame.pressed]}
    >
      {content}
    </Pressable>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  // Each row draws a rule above it; the first row's is pushed out of the clipped card.
  cardRows: { marginTop: -1 },
  row: {
    alignItems: "center",
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  rowLabel: {
    color: colors.text,
    flexGrow: 1,
    flexShrink: 1,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "600",
  },
  rowValue: { color: colors.textMuted, flexShrink: 3, fontFamily: fonts.sans, fontSize: fontSizes.sm },
}));
