import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { handCursor } from "../ui/pointer";

/** The styles of the Archive: its toolbar and the rows of its cards. */
export const useArchiveStyles = makeThemedStyles((colors, { fonts, isCompact, radii }) => {
  const meta = { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm };
  return {
    frame: { backgroundColor: colors.page, flex: 1 },
    heading: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
    hovered: { backgroundColor: colors.controlHover },
    main: { alignItems: "center", flex: 1, flexDirection: "row", gap: 12, minWidth: 180 },
    meta,
    page: { gap: 18, maxWidth: 936, padding: 28, width: "100%" },
    pageNarrow: { padding: 12 },
    panel: { gap: 18 },
    pressable: handCursor,
    row: {
      alignItems: "center",
      borderColor: colors.border,
      borderTopWidth: 1,
      columnGap: 12,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-end",
      paddingHorizontal: 14,
      paddingVertical: isCompact ? 6 : 10,
      rowGap: 8,
    },
    search: {
      backgroundColor: colors.control,
      borderColor: colors.edge,
      borderRadius: radii.md,
      borderWidth: 1,
      color: colors.text,
      flex: 1,
      fontFamily: fonts.sans,
      fontSize: fontSizes.md,
      minWidth: 200,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    section: { gap: 8 },
    spacer: { flex: 1 },
    tab: {
      ...handCursor,
      borderColor: "transparent",
      borderRadius: radii.sm,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    tabActive: { backgroundColor: colors.canvas, borderColor: colors.edge },
    tabs: { backgroundColor: colors.controlActive, borderRadius: radii.md, flexDirection: "row", gap: 2, padding: 2 },
    tabText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "500" },
    tabTextActive: { color: colors.text, fontWeight: "600" },
    title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
    toolbar: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8 },
    words: { flex: 1, gap: 2, minWidth: 0 },
  };
});
