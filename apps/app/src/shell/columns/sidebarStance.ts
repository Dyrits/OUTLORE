import type { SidebarMode, SidebarSide } from "../../foundation/sidebarPreferenceRules";
import { dockFrom } from "../../foundation/windowWidths";
import { type RailState, railWidthIn } from "../railStore";
import { columnFrameOf } from "./columnPlan";

// Where the sidebar stands in a wide window, from the window's width and the owner's choices (realm-workspaces, task
// 07). The window's frame, the sidebar's key, and the column plan all read it here.

/**
 * Where the sidebar stands (CHG-0562): floating over the panes until the pointer asks for it, pinned in the frame beside
 * them, or docked there for good. Pinning is the overlay's own choice, made with the top bar's button; the Docked mode
 * is a sidebar that is pinned all the time, with its own handle to hide it.
 */
export type SidebarPlacement = "docked" | "floating" | "pinned";

/**
 * What Command or Control and B does (realm-workspaces, review fix B): where the sidebar can only be tucked, the key
 * opens and closes the floating one and leaves the docked rail's hidden state alone; where it can be docked, the overlay
 * pins or unpins, as the top bar's button does, and the docked rail hides or shows.
 */
export type SidebarHotkeyAction = "toggle-floating" | "toggle-pin" | "toggle-rail";

/** What the owner chose for the sidebar, and the window it is in. */
export type SidebarChoices = {
  readonly isPinned?: boolean | undefined;
  readonly mode: SidebarMode;
  readonly rail: RailState;
  readonly windowWidth: number;
};

/** Where the sidebar stands, and what follows from it for the frame. */
export type SidebarStance = {
  /** The edge of the frame the sidebar stands at, or null while it takes no room there and is tucked away. */
  readonly frameSide: SidebarSide | null;
  /** The frame's gap between panels. */
  readonly gap: number;
  readonly hotkey: SidebarHotkeyAction;
  readonly placement: SidebarPlacement;
  /** The width the sidebar is drawn at, in the frame or floating. */
  readonly railWidth: number;
};

/**
 * What the column plan reads of the sidebar (review fix B): whether the owner has it in the frame, which only a docked
 * one shown or a pinned overlay is, and the rail's width held within a quarter of the window.
 */
export function sidebarInputOf({ isPinned, mode, rail, windowWidth }: SidebarChoices): {
  readonly isSidebarShownDocked: boolean;
  readonly sidebarWidth: number;
} {
  return {
    isSidebarShownDocked: mode === "docked" ? !rail.isHidden : isPinned === true,
    sidebarWidth: railWidthIn(rail, windowWidth),
  };
}

const placementOf = ({ isPinned, mode, windowWidth }: SidebarChoices): SidebarPlacement => {
  if (windowWidth < dockFrom) return "floating";
  if (mode === "docked") return "docked";
  return isPinned === true ? "pinned" : "floating";
};

const hotkeyOf = ({ mode, windowWidth }: SidebarChoices): SidebarHotkeyAction => {
  if (windowWidth < dockFrom) return "toggle-floating";
  return mode === "overlay" ? "toggle-pin" : "toggle-rail";
};

/** The sidebar's stance in a wide window, with the gap the owner chose between panels and the side it is pinned to. */
export function sidebarStanceOf(
  input: SidebarChoices & { readonly islandGap: number; readonly side: SidebarSide },
): SidebarStance {
  const placement = placementOf(input);
  const chosen = sidebarInputOf(input);
  const frame = columnFrameOf({ ...chosen, islandGap: input.islandGap, windowWidth: input.windowWidth });
  return {
    // A docked sidebar stands at the left; only a pinned one takes the side the owner gave it.
    frameSide: frame.isDocked ? (placement === "pinned" ? input.side : "left") : null,
    gap: frame.gap,
    hotkey: hotkeyOf(input),
    placement,
    // The plan's width where it stands in the frame, so a quarter of the window never squeezes the columns.
    railWidth: frame.isDocked ? frame.sidebarWidth : chosen.sidebarWidth,
  };
}
