import { fontSizes, makeThemedStyles, outlineOf, roundOf } from "../foundation/theme";
import { handCursor } from "../ui/pointer";

/** The styles of the compact lore list: the toolbar, the rows, and what an opened row adds. */
export const useLoreStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const field = { ...outlineOf(colors, outlineWidth), ...roundOf(radii), backgroundColor: colors.control };
  return {
    actions: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 4, paddingTop: 4 },
    add: { ...handCursor, ...field, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
    addText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
    composer: { ...field, backgroundColor: colors.canvas, marginHorizontal: 8, padding: 10 },
    count: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, paddingHorizontal: 12 },
    detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, lineHeight: 18 },
    divider: { backgroundColor: colors.edge, height: 1 },
    expanded: { backgroundColor: colors.controlActive, gap: 2, paddingBottom: 10, paddingHorizontal: 12 },
    hovered: { backgroundColor: colors.controlHover },
    list: { paddingBottom: 12 },
    meta: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
    open: { backgroundColor: colors.controlActive },
    row: { ...handCursor, gap: 2, paddingHorizontal: 12, paddingVertical: 8 },
    search: {
      ...field,
      color: colors.text,
      flex: 1,
      fontFamily: fonts.sans,
      fontSize: fontSizes.md,
      minWidth: 140,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    text: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, lineHeight: 20 },
    toolbar: {
      alignItems: "center",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      zIndex: 2,
    },
  };
});
