import { makeThemedStyles } from "../foundation/theme";
import { isHovered } from "../ui/pointer";

export { isHovered };

/** Reactive hook returning the sidebar frame's styles for the active theme. */
export const useRailStyles = makeThemedStyles((colors) => ({
  sidebarDesktop: { backgroundColor: colors.page, borderRightWidth: 0 },
  sidebarLeftDivider: { borderLeftColor: colors.edge, borderLeftWidth: 1 },
}));
