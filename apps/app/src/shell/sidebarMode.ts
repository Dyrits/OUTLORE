import type { SidebarMode, SidebarSide } from "../foundation/sidebarPreferenceRules";

// The rules of the overlay sidebar (CHG-0560): when the pointer asks it to open or close, and how long it waits. The
// frame only listens to the pointer and does what these say, so the rules run in plain Node.

/** How far from the window's edge the pointer opens the sidebar, in pixels. */
export const hotZoneWidth = 6;

/** The DOM id of the overlay sidebar's panel, whose contents count as the panel wherever they are drawn. */
export const overlayPanelId = "outlore-sidebar-overlay";

/**
 * How long the pointer waits before the overlay opens or closes, in milliseconds. Opening waits longer so that a stray
 * pointer crossing the edge does not trigger it; closing is quicker, with a short grace for a pointer that slips out.
 */
export const overlayDelays = { close: 160, open: 220 } as const;

/** What the pointer asks of the overlay: to open, to close, or to leave it as it is. */
export type OverlayWish = "open" | "close" | "stay";

/** Where the pointer, the window and the panel stand. `x` is the pointer's distance from the window's left; null once it has left the window. */
type Geometry = { panelWidth: number; side: SidebarSide; windowWidth: number; x: number | null };

/** How far a point is from the edge the sidebar belongs to. */
const distanceFromEdge = ({ side, windowWidth, x }: Geometry & { x: number }) =>
  side === "left" ? x : windowWidth - x;

/** Whether a press at `x` falls past the open panel, where it dismisses it. */
export const isOutsideOverlay = (geometry: Geometry & { x: number }): boolean =>
  distanceFromEdge(geometry) > geometry.panelWidth;

/** Whether a press dismisses the open panel: one past it that falls on nothing the panel draws beside itself. */
export const isDismissingPress = (input: Geometry & { isOverContent: boolean; x: number }): boolean =>
  !input.isOverContent && isOutsideOverlay(input);

/**
 * What the pointer asks of the overlay. Shut, it opens at the edge. Open, it closes when the pointer goes past the
 * panel or out of the window, except over something the panel draws beside itself, such as a flyout, and while the
 * panel's own edge is dragged, which keeps it open: the resizer is in it.
 */
export const overlayWishOf = (
  input: Geometry & { isOpen: boolean; isOverContent: boolean; isResizing: boolean },
): OverlayWish => {
  const { x } = input;
  if (input.isOpen) {
    if (input.isResizing || input.isOverContent) return "stay";
    if (x === null) return "close";
    return isOutsideOverlay({ ...input, x }) ? "close" : "stay";
  }
  if (x === null) return "stay";
  return distanceFromEdge({ ...input, x }) < hotZoneWidth ? "open" : "stay";
};

/**
 * Where the sidebar stands (CHG-0562): floating over the panes until the pointer asks for it, pinned in the frame beside
 * them, or docked there for good. Pinning is the overlay's own choice, made with the top bar's button; the Docked mode
 * is a sidebar that is pinned all the time, with its own handle to hide it.
 */
export type SidebarPlacement = "docked" | "floating" | "pinned";

export const sidebarPlacementOf = (input: { isPinned: boolean; mode: SidebarMode }): SidebarPlacement => {
  if (input.mode === "docked") return "docked";
  return input.isPinned ? "pinned" : "floating";
};
