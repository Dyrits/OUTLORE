import { statusBarInset } from "../foundation/native/statusBarInset";
import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** Reactive hook returning the app's connection screen and remote-host banner styles around the window frame. */
export const useAppStyles = makeThemedStyles((colors, { fonts }) => ({
  backButton: { marginTop: 16 },
  backText: { color: colors.highlight, fontSize: fontSizes.md, textDecorationLine: "underline" },
  banner: {
    alignItems: "center",
    backgroundColor: colors.dangerSoft,
    borderBottomColor: colors.danger,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bannerLink: { color: colors.highlight, fontSize: fontSizes.md, textDecorationLine: "underline" },
  bannerText: { color: colors.dangerText, flex: 1, fontSize: fontSizes.md },
  center: {
    alignItems: "center",
    backgroundColor: colors.frame,
    flex: 1,
    justifyContent: "center",
    paddingTop: statusBarInset,
  },
  connecting: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.base },
  connectingDetail: { color: colors.textDim, fontFamily: fonts.sans, fontSize: fontSizes.sm, marginTop: 6 },
  crestPillSlot: { marginTop: 20 },
  root: { flex: 1 },
  // The outermost view: below the phone's status bar, in the top bar's colour so the bar reads as one band.
  screen: {
    ...(statusBarInset > 0 && { backgroundColor: colors.sidebar }),
    flex: 1,
    paddingTop: statusBarInset,
  },
}));
