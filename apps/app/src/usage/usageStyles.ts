import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** The styles the Reserves page's cards and rows share. */
export const useUsageStyles = makeThemedStyles((colors, { fonts, isCompact, radii }) => {
  const meta = { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm };
  return {
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.lg,
      borderWidth: 1,
      gap: 10,
      padding: 16,
    },
    heading: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
    meta,
    name: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
    percent: { ...meta, color: colors.textSecondary, fontWeight: "600", minWidth: 64, textAlign: "right" },
    row: {
      alignItems: "center",
      borderColor: colors.border,
      borderTopWidth: 1,
      columnGap: 12,
      flexDirection: "row",
      flexWrap: "wrap",
      paddingHorizontal: 14,
      paddingVertical: isCompact ? 8 : 12,
      rowGap: 8,
    },
    section: { gap: 8 },
    words: { flex: 1, gap: 2, minWidth: 180 },
  };
});
