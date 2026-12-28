import { useEffect, useLayoutEffect, useRef } from "react";

// The keyboard around the panel on the right (realm-workspaces, CHG-1088): Escape ends its Expand, and the focus that a
// change takes away goes back to the stage.

/** What an input types in before the stage takes an Escape: a field, an editable, or the terminal's own surface. */
const typingOwners = "[contenteditable]:not([contenteditable='false']), [class*='xterm'], input, select, textarea";

/** What lies over the stage and closes with an Escape of its own: a menu, or a dialog in its own layer. */
const overlays = "[aria-modal='true'], [role='dialog'], [role='menu']";

/** What the page says of an Escape keydown, which says whether the panel takes it. */
export type EscapeSighting = {
  /** Whether a menu or a dialog is open over the stage. */
  readonly isOverlayOpen: boolean;
  /** Whether an earlier handler already took the key. */
  readonly isTaken: boolean;
  /** Whether an input (a composer, a search field) or the terminal has the focus. */
  readonly isTyping: boolean;
};

/** Whether the panel takes an Escape: never one that an earlier handler, an input, a menu or a dialog owns. */
export const isEscapeForPanel = (sighting: EscapeSighting): boolean =>
  !sighting.isTaken && !sighting.isTyping && !sighting.isOverlayOpen;

/** Whether a key's target lies in what a selector names; the document itself, which has no elements under it, does not. */
const liesIn = (target: unknown, selector: string): boolean =>
  typeof target === "object" &&
  target !== null &&
  "closest" in target &&
  typeof target.closest === "function" &&
  target.closest(selector) !== null;

/** Whether a menu or a dialog is drawn over the stage, wherever the key itself was typed. */
const isOverlayOpen = (): boolean =>
  Array.from(document.querySelectorAll(overlays)).some((overlay) => overlay.getClientRects().length > 0);

/**
 * Ends the panel's Expand on Escape while it is expanded and the stage is in view, and nothing else (CHG-0957). The listener
 * sits on the document in the bubble phase, so an input, a menu or the terminal hears the key first.
 */
export function useEscapeShrink(isActive: boolean, onEscape: () => void): void {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    if (!isActive || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const sighting = {
        isOverlayOpen: liesIn(event.target, overlays) || isOverlayOpen(),
        isTaken: event.defaultPrevented,
        isTyping: liesIn(event.target, typingOwners),
      };
      if (!isEscapeForPanel(sighting)) return;
      // Taken, so that a listener later on the page does not act on the same key.
      event.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isActive]);
}

/**
 * When the panel closes and takes the focus with it, gives the focus to the frame in the middle. A focus that rests
 * elsewhere on the page stays there.
 */
export function useFocusBackOnClose(isPanelOpen: boolean, frameId: string): void {
  const wasOpen = useRef(isPanelOpen);
  useLayoutEffect(() => {
    const isClosed = wasOpen.current && !isPanelOpen;
    wasOpen.current = isPanelOpen;
    if (!isClosed || typeof document === "undefined") return;
    const active = document.activeElement;
    // A pane hidden rather than removed keeps its controls in the page without drawing them.
    if (active !== null && active !== document.body && active.isConnected && active.getClientRects().length > 0) return;
    document.getElementById(frameId)?.focus();
  }, [frameId, isPanelOpen]);
}

/** The two frames of the stage, as a selector. */
const stageFrames = "[id='stage-channel'], [id='stage-panel']";

/**
 * When the panel changes what it shows and the control that had the focus goes with it (a row, a back arrow, Show the
 * panel), gives the focus to the panel. A focus that rests elsewhere on the page stays there.
 */
export function useFocusKeptOnChange(view: string, frameId: string): void {
  const wasInStage = useRef(false);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onFocus = (event: FocusEvent) => {
      wasInStage.current = liesIn(event.target, stageFrames);
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);
  const shown = useRef(view);
  useLayoutEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    if (!wasInStage.current || typeof document === "undefined") return;
    const active = document.activeElement;
    if (active !== null && active !== document.body && active.isConnected && active.getClientRects().length > 0) return;
    document.getElementById(frameId)?.focus();
  }, [view, frameId]);
}
