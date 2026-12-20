import type { ReactNode } from "react";
import { View } from "react-native";
import { useFrameRoles } from "../foundation/frameRoles";
import type { SidebarSide } from "../foundation/sidebarPreferenceRules";
import { makeThemedStyles } from "../foundation/theme";
import { overlayPanelId } from "./sidebarMode";

// The panel is moved off the window with a transform, not unmounted: the sidebar keeps its folds and its open dialogs
// (a new outpost, a confirmation of a move) when the pointer leaves, and a dialog is not closed under the owner's hand.
const slide = { transitionDuration: "140ms", transitionProperty: "transform" } as object;

/**
 * The sidebar as an overlay (CHG-0560): it floats over the panes along the window's edge without moving them, over
 * the quest panel and Chronicler's column too. `children` is the sidebar itself, sized to `width`; the frame decides,
 * with `useSidebarOverlay`, when it is `isOpen`.
 */
export function SidebarOverlay({
  children,
  isOpen,
  side,
  width,
}: {
  children: ReactNode;
  isOpen: boolean;
  side: SidebarSide;
  width: number;
}) {
  const local = useLocalStyles();
  // In the Islands layout the sidebar is an island of its own, standing off the window's edges by the gap.
  const frame = useFrameRoles();
  const { gap } = frame;
  const hiddenOffset = side === "left" ? -width - gap - 16 : width + gap + 16;
  return (
    <View
      accessibilityElementsHidden={!isOpen}
      nativeID={overlayPanelId}
      style={[
        local.panel,
        side === "left" ? local.left : local.right,
        frame.overlayOf({ isOpen, side }),
        { transform: [{ translateX: isOpen ? 0 : hiddenOffset }], width },
        slide,
        { pointerEvents: isOpen ? "auto" : "none" },
      ]}
    >
      {children}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  left: { borderRightWidth: 1, left: 0 },
  panel: {
    backgroundColor: colors.page,
    borderColor: colors.edge,
    bottom: 0,
    // A row, so the sidebar stretches to the window's height as it does in the frame.
    flexDirection: "row",
    position: "absolute",
    top: 0,
    // Above the panes and the columns, and above the handles that straddle their edges.
    zIndex: 20,
  },
  right: { borderLeftWidth: 1, right: 0 },
}));
