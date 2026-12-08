import { useCallback, useEffect, useRef } from "react";
import { focusableSelector, trappedFocusIndex } from "./quickOpen";
import { useEscapeKey } from "./realmSidebar";

type Control = { readonly focus: () => void; readonly isConnected: boolean };
type Sheet = {
  readonly contains: (node: unknown) => boolean;
  readonly querySelectorAll: (selector: string) => ArrayLike<Control>;
};

const isSheet = (node: unknown): node is Sheet =>
  typeof node === "object" && node !== null && "contains" in node && "querySelectorAll" in node;

const isControl = (node: unknown): node is Control => typeof node === "object" && node !== null && "focus" in node;

/**
 * Makes the phone's sheet a dialog on the web: the focus moves into it as it opens, Tab stays in it, Escape closes it,
 * and closing gives the focus back. It is no modal window, so the bar beneath is not covered by one, and focus the
 * owner takes there is left alone. The returned ref goes on the sheet. Does nothing on a device, which has no document.
 */
export function usePhoneSheetDialog(onClose: () => void) {
  const sheet = useRef<unknown>(null);
  useEscapeKey(true, onClose);
  useEffect(() => {
    const frame = sheet.current;
    if (typeof document === "undefined" || !isSheet(frame)) return;
    // Read after the commit's cleanups, so a window closing as the sheet opens has already given its own focus back.
    const opener: unknown = document.activeElement;
    const controls = () => Array.from(frame.querySelectorAll(focusableSelector));
    controls()[0]?.focus();
    // The focus is the sheet's while it is on one of its controls, or on nothing but the page.
    const isHeld = () => document.activeElement === document.body || frame.contains(document.activeElement);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !isHeld()) return;
      const listed = controls();
      const focused = listed.findIndex((control) => Object.is(control, document.activeElement));
      const next = trappedFocusIndex(focused, listed.length, event.shiftKey);
      if (next === null) return;
      event.preventDefault();
      listed[next]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // The sheet has left the page by now, so focus it held is on the page itself.
      if (isHeld() && opener !== document.body && isControl(opener) && opener.isConnected) opener.focus();
    };
  }, []);
  return useCallback((node: unknown) => {
    sheet.current = node;
  }, []);
}
