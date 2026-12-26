import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { handCursor } from "../ui/pointer";

/** Layout and theme tokens for the outpost creation dialog's fields. */
export const useOutpostModalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  error: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.md },
  field: { gap: 6 },
  folder: { alignItems: "center", flexDirection: "row", gap: 10, ...handCursor },
  input: {
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    minHeight: 36,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  label: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "600" },
  path: { color: colors.text, flex: 1, fontFamily: fonts.mono, fontSize: fontSizes.sm },
  pathEmpty: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
}));
