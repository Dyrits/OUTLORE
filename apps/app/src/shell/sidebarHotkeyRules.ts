import type { SidebarMode } from "../foundation/sidebarPreferenceRules";
import { dockFrom } from "./columns/columnPlan";

/**
 * What Command or Control and B does (realm-workspaces, review fix B): below 1400 px the sidebar is only ever tucked,
 * shown on request, so the key opens and closes the floating sidebar and leaves the remembered hidden state of the
 * docked rail alone; from 1400 px the overlay pins or unpins, as the top bar's button does, and the docked rail hides
 * or shows.
 */
export type SidebarHotkeyAction = "toggle-floating" | "toggle-pin" | "toggle-rail";

/** The action the sidebar hotkey takes in this mode at this window width. */
export function sidebarHotkeyOf(input: {
  readonly mode: SidebarMode;
  readonly windowWidth: number;
}): SidebarHotkeyAction {
  if (input.windowWidth < dockFrom) return "toggle-floating";
  return input.mode === "overlay" ? "toggle-pin" : "toggle-rail";
}
