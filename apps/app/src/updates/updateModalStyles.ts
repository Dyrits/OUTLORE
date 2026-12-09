import { fontSizes, makeThemedStyles, outlineOf } from "../foundation/theme";

/** The look shared by the dialogs about updates. */
export const useUpdateModalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    backdrop: {
      alignItems: "center",
      backgroundColor: "rgba(5,10,18,0.7)",
      flex: 1,
      justifyContent: "center",
      padding: 20,
    },
    body: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.base, lineHeight: 20 },
    button: {
      ...outline,
      backgroundColor: colors.canvas,
      borderRadius: radii.sm,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    buttonText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
    done: { backgroundColor: colors.accent, borderRadius: radii.sm, paddingHorizontal: 18, paddingVertical: 8 },
    doneOff: { opacity: 0.4 },
    doneText: { color: colors.onAccent, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
    error: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.md },
    footer: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "flex-end" },
    heading: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "700" },
    menu: {
      ...outline,
      backgroundColor: colors.page,
      borderRadius: radii.xl,
      gap: 12,
      maxWidth: 520,
      padding: 20,
      width: "100%",
    },
    notes: { ...outline, backgroundColor: colors.canvas, borderRadius: radii.md, maxHeight: 240, padding: 10 },
    notesText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, lineHeight: 19 },
    title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xl, fontWeight: "700" },
  };
});
