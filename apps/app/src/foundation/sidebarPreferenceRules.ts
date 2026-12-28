/** How the sidebar sits in the window: floating over the panes until the pointer asks for it, or kept in the frame. */
export const sidebarModes = ["overlay", "docked"] as const;
export type SidebarMode = (typeof sidebarModes)[number];

/** The edge of the window the overlay sidebar belongs to. */
export const sidebarSides = ["left", "right"] as const;
export type SidebarSide = (typeof sidebarSides)[number];

/** The mode a stored value names; anything unknown, or nothing stored, is the overlay (CHG-0560). */
export const sidebarModeOf = (stored: string | null): SidebarMode =>
  sidebarModes.find((mode) => mode === stored) ?? "overlay";

/** The side a stored value names; anything unknown, or nothing stored, is the left edge. */
export const sidebarSideOf = (stored: string | null): SidebarSide =>
  sidebarSides.find((side) => side === stored) ?? "left";

/**
 * Whether the sidebar is pinned. A device that never chose a pin or a mode has it in sight, since it picks what the window
 * shows (CHG-1088); one where the owner chose the overlay keeps it.
 */
export const sidebarPinnedOf = (storedPin: string | null, storedMode: string | null): boolean =>
  storedPin === null ? storedMode === null : storedPin === "true";
