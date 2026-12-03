import { useCallback, useLayoutEffect, useRef } from "react";

/** What returning focus asks of a control: to take focus, and whether it is still on the page. */
type Control = { readonly focus: () => void; readonly isConnected: boolean };

const isControl = (element: unknown): element is Control =>
  typeof element === "object" && element !== null && "focus" in element && "isConnected" in element;

// Null on native, which has no document, and while focus is on nothing but the page itself.
const readFocusedControl = (): Control | null => {
  if (typeof document === "undefined") return null;
  const focused: unknown = document.activeElement;
  return focused !== document.body && isControl(focused) ? focused : null;
};

const isWithin = (frame: unknown, control: Control) =>
  typeof frame === "object" &&
  frame !== null &&
  "contains" in frame &&
  typeof frame.contains === "function" &&
  frame.contains(control) === true;

/**
 * Returns focus, as a panel over the page closes, to the control that opened it for the place it lists: `frameRef` goes on the panel,
 * `returnFocus` runs before it closes, and focus that has moved elsewhere on the page stays there.
 */
export function useFocusReturn(placeKey: string) {
  const frame = useRef<unknown>(null);
  const opener = useRef<Control | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another place listed means another control opened it.
  useLayoutEffect(() => {
    const focused = readFocusedControl();
    opener.current = focused === null || isWithin(frame.current, focused) ? null : focused;
  }, [placeKey]);
  const frameRef = useCallback((node: unknown) => {
    frame.current = node;
  }, []);
  const returnFocus = useCallback(() => {
    const focused = readFocusedControl();
    if (focused !== null && !isWithin(frame.current, focused)) return;
    if (opener.current?.isConnected) opener.current.focus();
  }, []);
  return { frameRef, returnFocus };
}
