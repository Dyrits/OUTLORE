import { useEffect, useRef } from "react";

/**
 * Shows or hides the sidebar with Command or Control and B, as in editors: what the key does at each width is
 * `sidebarStanceOf`'s to say (it floats the sidebar, pins the overlay, or hides the docked rail); the browser's own
 * handling is kept elsewhere.
 */
export function useSidebarHotkey(toggle: () => void) {
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggleRef.current();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
