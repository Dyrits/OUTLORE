import { fontSizes, makeThemedStyles } from "../../foundation/theme";

// Reactive styles for the Realm sidebar (realm-workspaces): the header with its Crest and usage ring, the search
// row, the quiet sections, and the floating pill dock of the Workshop and the Realm Crests (options-3 prototype).

/** Reactive styles for the Realm sidebar header, search trigger, notice, and floating dock. */
export const useRealmSidebarStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  body: { flex: 1 },
  bodyContent: { gap: 10, paddingBottom: 12, paddingTop: 4 },
  // Laid out by the dock, above its pill, whose height follows the Crests; it covers the list, so it has a ground.
  bottomNotice: {
    backgroundColor: colors.sidebar,
    borderRadius: radii.sm,
    color: colors.dangerText,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    marginHorizontal: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    textAlign: "center",
  },
  chronicleTag: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  chronicleTagText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  container: { backgroundColor: colors.sidebar, borderRightColor: colors.border, borderRightWidth: 1, flex: 1 },
  dock: {
    alignItems: "center",
    bottom: 12,
    gap: 4,
    left: 0,
    pointerEvents: "box-none",
    position: "absolute",
    right: 0,
    zIndex: 5,
  },
  dockGear: { borderRadius: radii.pill, padding: 4 },
  dockGearActive: { backgroundColor: colors.accentSoft },
  dockPill: {
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: radii.pill,
    borderWidth: 1,
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.15)",
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dockSpace: { height: 64 },
  // Raised over the search row, the body and the dock, because the usage popover hangs below the header and cannot
  // leave its stacking context; the Workshop's menu stays above it.
  header: { alignItems: "center", flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingTop: 10, zIndex: 6 },
  headerIdentity: { flex: 1, gap: 1, minWidth: 0 },
  muted: { color: colors.textMuted, flexShrink: 0, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  notice: {
    color: colors.dangerText,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    paddingHorizontal: 12,
    paddingTop: 6,
  },
  realmName: { color: colors.text, fontFamily: fonts.sans, fontSize: 15, fontWeight: "700" },
  root: { flex: 1, zIndex: 10 },
}));
