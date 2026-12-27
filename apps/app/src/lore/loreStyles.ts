import { fontSizes, makeThemedStyles, outlineOf, roundOf } from "../foundation/theme";
import { handCursor } from "../ui/pointer";

/** The styles of the compact lore list: the toolbar, the rows, and what an opened row adds. */
export const useLoreStyles = makeThemedStyles((colors, { fonts, isCompact, outlineWidth, radii }) => {
  const field = { ...outlineOf(colors, outlineWidth), ...roundOf(radii), backgroundColor: colors.control };
  const meta = { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm };
  return {
    add: {
      ...handCursor,
      ...roundOf(radii),
      alignItems: "center",
      backgroundColor: colors.accent,
      justifyContent: "center",
      minHeight: 32,
      paddingHorizontal: 14,
    },
    addText: { color: colors.onAccent, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
    badge: {
      ...roundOf(radii),
      alignItems: "center",
      backgroundColor: colors.control,
      paddingVertical: 2,
      width: 92,
    },
    badgeText: { ...meta, color: colors.textSecondary, fontWeight: "700" },
    body: { gap: 12 },
    composer: { ...field, backgroundColor: colors.canvas, padding: 10 },
    count: meta,
    detail: { ...meta, lineHeight: 18 },
    editor: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 6 },
    editorField: { flexBasis: 200, flexGrow: 1 },
    entry: { borderColor: colors.border, borderTopWidth: 1 },
    expanded: { backgroundColor: colors.controlActive, gap: 2, paddingBottom: 10, paddingHorizontal: 12 },
    frame: { backgroundColor: colors.page, flex: 1 },
    hovered: { backgroundColor: colors.controlHover },
    line: { alignItems: "center", flexDirection: "row", paddingRight: 6 },
    meta,
    open: { backgroundColor: colors.controlActive },
    // A page holds its column to a readable width; a pane is as wide as it is.
    page: { maxWidth: 1016, padding: 28, width: "100%" },
    pageNarrow: { padding: 12 },
    refusal: { paddingBottom: 8, paddingHorizontal: 12 },
    row: {
      ...handCursor,
      alignItems: "center",
      flex: 1,
      flexDirection: "row",
      gap: 12,
      minWidth: 0,
      paddingHorizontal: 12,
      paddingVertical: isCompact ? 6 : 10,
    },
    // On a narrow page the scopes take a line of their own and share its width.
    scopeRow: { width: "100%" },
    search: {
      ...field,
      color: colors.text,
      flex: 1,
      fontFamily: fonts.sans,
      fontSize: fontSizes.md,
      minWidth: 200,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    text: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600", lineHeight: 20 },
    toolbar: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8, zIndex: 2 },
    words: { flex: 1, gap: 2, minWidth: 0 },
  };
});
