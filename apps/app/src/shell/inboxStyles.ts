import { fontSizes, makeThemedStyles, outlineOf } from "../foundation/theme";

/** The styles of the Inbox page: the list column, its sections, and the mailbox's preview pane. */
export const useInboxStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    column: { alignSelf: "center", gap: 24, maxWidth: 680, width: "100%" },
    columnMailbox: { gap: 20, width: "100%" },
    empty: {
      ...outline,
      alignItems: "center",
      backgroundColor: colors.canvas,
      borderRadius: radii.lg,
      gap: 8,
      paddingHorizontal: 28,
      paddingVertical: 40,
    },
    emptyHint: {
      color: colors.textMuted,
      fontFamily: fonts.sans,
      fontSize: fontSizes.sm,
      lineHeight: 18,
      maxWidth: 360,
      textAlign: "center",
    },
    emptyTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
    errorCard: {
      alignItems: "center",
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerText,
      borderRadius: radii.lg,
      borderWidth: 1,
      flexDirection: "row",
      gap: 12,
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    header: {
      alignItems: "baseline",
      borderBottomColor: colors.border,
      borderBottomWidth: 1,
      flexDirection: "row",
      gap: 12,
      justifyContent: "space-between",
      paddingBottom: 14,
    },
    heading: {
      color: colors.text,
      fontFamily: fonts.sans,
      fontSize: fontSizes.title,
      fontWeight: "600",
      lineHeight: 28,
    },
    listPane: { borderRightColor: colors.border, borderRightWidth: 1, flexShrink: 0, width: 380 },
    mailbox: { backgroundColor: colors.page, flex: 1, flexDirection: "row" },
    page: { backgroundColor: colors.page, flex: 1 },
    preview: { flex: 1, minWidth: 0 },
    previewPrompt: { alignItems: "center", flex: 1, gap: 8, justifyContent: "center", padding: 28 },
    previewPromptText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.base },
    scrollContent: { flexGrow: 1, paddingHorizontal: 28, paddingVertical: 28 },
    section: { gap: 8 },
    sectionCard: {
      ...outline,
      backgroundColor: colors.canvas,
      borderRadius: radii.lg,
      overflow: "hidden",
    },
    sectionCount: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "500" },
    sectionHeader: { alignItems: "baseline", flexDirection: "row", gap: 8, paddingHorizontal: 2 },
    sectionTitle: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "600" },
    summary: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  };
});
