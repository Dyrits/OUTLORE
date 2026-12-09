import { fontSizes, makeThemedStyles, outlineOf, roundOf } from "../foundation/theme";

/** Styles shared by the queued message tray and each of its rows. */
export const useQueuedMessageStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    actionButton: {
      alignItems: "center",
      backgroundColor: colors.control,
      borderColor: colors.edge,
      borderRadius: radii.md,
      borderWidth: 1,
      flexDirection: "row",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    actionButtonHover: { backgroundColor: colors.controlHover },
    actions: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 6 },
    actionText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
    clearAll: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
    disabled: { opacity: 0.38 },
    editor: { gap: 8 },
    editorActions: { alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "flex-end" },
    header: { alignItems: "center", flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
    headerText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
    headerToggle: { alignItems: "center", flexDirection: "row", gap: 6 },
    iconButton: { alignItems: "center", borderRadius: radii.sm, justifyContent: "center", padding: 5 },
    iconButtonHover: { backgroundColor: colors.controlHover },
    list: { maxHeight: 220 },
    numberBadge: {
      alignItems: "center",
      backgroundColor: colors.accentSoft,
      borderRadius: radii.pill,
      height: 18,
      justifyContent: "center",
      width: 18,
    },
    numberBadgeSteered: { backgroundColor: colors.accent },
    numberText: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
    numberTextSteered: { color: colors.onAccent },
    preview: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.md, minWidth: 120 },
    row: {
      backgroundColor: colors.canvas,
      borderTopColor: colors.border,
      borderTopWidth: 1,
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    rowLine: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8 },
    steerActive: { backgroundColor: colors.accentSoft, borderColor: colors.accentText },
    steerActiveText: { color: colors.accentText },
    tray: { ...outline, ...roundOf(radii), backgroundColor: colors.surface, marginBottom: 6, overflow: "hidden" },
    trayError: { paddingBottom: 6, paddingHorizontal: 12 },
  };
});
