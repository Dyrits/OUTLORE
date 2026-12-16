import { fontSizes, makeThemedStyles } from "../foundation/theme";

// Reactive styles for the window's top bars and the quest panel's column: the wide window's bar over the content,
// the narrow window's bar, and the quest column's own header and edge.

/** Reactive styles for the wide and narrow top bars, their icons, and the quest panel's column. */
export const useTopBarStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  crumbCurrent: { color: colors.onGround },
  crumbPinned: { paddingLeft: 6 },
  crumbText: { fontFamily: fonts.sans, fontSize: fontSizes.lg },
  narrowActions: { alignItems: "center", flexDirection: "row" },
  narrowBar: { height: 52 },
  narrowIcon: { alignItems: "center", borderRadius: radii.pill, height: 38, justifyContent: "center", width: 38 },
  narrowTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "600" },
  narrowTitleBox: { alignItems: "center", flex: 1, flexDirection: "row", gap: 8, minWidth: 0 },
  panelIcon: {
    borderColor: colors.onGround,
    borderRadius: 3,
    borderWidth: 1.5,
    flexDirection: "row",
    height: 13,
    overflow: "hidden",
    width: 16,
  },
  panelIconEnd: { borderColor: colors.onGround, borderLeftWidth: 1.5, marginLeft: "auto", width: 5 },
  panelIconLeft: { borderColor: colors.onGround, borderRightWidth: 1.5, width: 5 },
  panelIconRight: { justifyContent: "flex-end" },
  questBody: { backgroundColor: colors.page, flex: 1 },
  questClose: { color: colors.highlight, fontSize: fontSizes.base, paddingHorizontal: 4 },
  questColumn: { borderColor: colors.edge, borderLeftWidth: 1 },
  questColumnIsland: { borderLeftWidth: 0 },
  questColumnNarrow: { flex: 1 },
  spacer: { flex: 1 },
  topBar: {
    alignItems: "center",
    backgroundColor: colors.sidebar,
    borderBottomColor: colors.edge,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 10,
    height: 40,
    paddingHorizontal: 10,
  },
  topBarIsland: { backgroundColor: "transparent", borderBottomWidth: 0 },
  topBarTitle: { paddingLeft: 82 },
  topIcon: { alignItems: "center", borderRadius: radii.sm, height: 28, justifyContent: "center", width: 28 },
  topIconActive: { backgroundColor: colors.ground },
  topIconOnCanvas: { backgroundColor: colors.controlActive },
}));
