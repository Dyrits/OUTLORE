import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** Styles shared by the Chronicler conversation shell, header, and chat pane. */
export const useChroniclerStyles = makeThemedStyles((colors, { fonts }) => ({
  body: { flex: 1 },
  chat: { flex: 1, gap: 8 },
  empty: { alignItems: "center", flex: 1, gap: 8, justifyContent: "center", paddingHorizontal: 24 },
  emptyText: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    maxWidth: 520,
    textAlign: "center",
  },
  emptyTitle: { color: colors.onGround, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
  handoff: { gap: 6 },
  hidden: { display: "none" },
  link: { color: colors.highlight, fontFamily: fonts.sans, fontSize: fontSizes.md },
  mobileTitle: { flexShrink: 1 },
  name: { flexShrink: 1 },
  page: { backgroundColor: colors.page, flex: 1, gap: 8, paddingBottom: 14, paddingHorizontal: 16, paddingTop: 12 },
  path: { flexShrink: 4, fontSize: fontSizes.sm },
  titleLine: { alignItems: "baseline", flex: 1, flexDirection: "row", gap: 8, minWidth: 0 },
}));
