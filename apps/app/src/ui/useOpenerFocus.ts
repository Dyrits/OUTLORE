import { useEffect, useState } from "react";

/**
 * The focused control, or, for an entry of a menu that is closing, the button that opened the menu, which bears the
 * menu's name. Null where there is no document.
 */
const readOpener = (): unknown => {
  if (typeof document === "undefined") return null;
  const focused = document.activeElement;
  const menuName = focused?.closest?.('[role="menu"]')?.getAttribute("aria-label");
  if (menuName == null) return focused;
  const buttons = [...document.querySelectorAll('[role="button"], button')];
  return buttons.find((button) => button.getAttribute("aria-label") === menuName) ?? focused;
};

/**
 * Gives the focus back, as a dialog closes, to the control that opened it. React Native Web's own trap notes that
 * control only after a field of the dialog has taken the focus, so it is noted here as the dialog is first drawn.
 */
export function useOpenerFocus() {
  const [opener] = useState(readOpener);
  useEffect(
    () => () => {
      if (typeof opener !== "object" || opener === null) return;
      if (!("isConnected" in opener) || opener.isConnected !== true) return;
      if ("focus" in opener && typeof opener.focus === "function") opener.focus();
    },
    [opener],
  );
}
