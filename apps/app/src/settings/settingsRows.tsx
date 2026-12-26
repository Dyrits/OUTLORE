import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** One card holding settings in rows, a hairline between them. */
export function SettingsRows({ children }: { children: ReactNode }) {
  const local = useLocalStyles();
  return (
    <View style={local.card}>
      <View style={local.rows}>{children}</View>
    </View>
  );
}

/** One setting of a card: its name and what it does, and its control at the right end or below when there is no room. */
export function SettingsRow({
  children,
  note,
  summary,
  title,
}: {
  children: ReactNode;
  /** Said under the summary, such as how things stand now. */
  note?: ReactNode;
  summary: string;
  title: string;
}) {
  const local = useLocalStyles();
  return (
    <View style={local.row}>
      <View style={local.words}>
        <Text style={local.title}>{title}</Text>
        <Text style={local.summary}>{summary}</Text>
        {note}
      </View>
      <View style={local.control}>{children}</View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, isCompact, radii }) => ({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  control: { flexDirection: "row", flexShrink: 1 },
  row: {
    alignItems: "center",
    borderColor: colors.border,
    borderTopWidth: 1,
    columnGap: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: isCompact ? 8 : 12,
    rowGap: 8,
  },
  // Every row draws the line above it; the card hides the first one's.
  rows: { marginTop: -1 },
  summary: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  words: { flexGrow: 1, flexShrink: 1, gap: 2, minWidth: 180 },
}));
