import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** What the quest's panel and an outpost's panel share: the scrolling column, its heading, and the labelled cards. */
export const usePanelStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  content: { gap: 18, paddingHorizontal: 24, paddingVertical: 20 },
  group: { gap: 8 },
  groupLabel: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
  hero: { gap: 6 },
  heroName: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.title,
    fontWeight: "700",
    lineHeight: 26,
  },
  heroRow: { alignItems: "center", flexDirection: "row", gap: 12, paddingRight: 34 },
  kicker: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "700" },
  panel: { backgroundColor: colors.page, flex: 1 },
  pressed: { backgroundColor: colors.controlActive },
}));
