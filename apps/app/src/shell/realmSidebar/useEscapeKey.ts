import { type RefObject, useEffect, useRef } from "react";

/** Calls `onEscape` when Escape is pressed while `isActive`, before any other listener of the document hears it. */
export function useEscapeKey(isActive: boolean, onEscape: () => void) {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    if (!isActive || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      latest.current();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [isActive]);
}

/** Closes an open menu on Escape and gives the focus back to the control that opened it, as a menu button does. */
export function useEscapeDismissal(onClose: () => void, trigger: RefObject<{ readonly focus: () => void } | null>) {
  useEscapeKey(true, () => {
    onClose();
    // Only a dismissal comes back here: a chosen item keeps the focus where its destination puts it.
    trigger.current?.focus();
  });
}
