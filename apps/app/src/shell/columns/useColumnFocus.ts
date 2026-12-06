import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  type EscapeSighting,
  type FocusRequest,
  focusForColumn,
  hostFocusIdsOf,
  isEscapeForColumns,
  returnFocusOf,
} from "./columnFocus";
import type { ColumnKind } from "./columnPlan";

// The focus in the columns after each gesture, and the Escape that ends an Expand (realm-workspaces, task 63). The
// decisions are columnFocus's, which is pure; this file reads the page and moves the focus on it.

/** The control that has the focus, or null when nothing does: the page itself, or a platform with no document. */
const focusedElement = (): Element | null => {
  if (typeof document === "undefined") return null;
  const active = document.activeElement;
  return active === null || active === document.body ? null : active;
};

/**
 * Whether a gesture may move the focus: it rests on nothing, or on a control the gesture hid or took away, which the
 * page has not moved it on from yet; or on the control that made the request; or the request forces it. A focus that
 * rests elsewhere on the page stays there.
 */
const mayMoveFocus = (request: FocusRequest): boolean => {
  if ("isForced" in request) return true;
  const active = focusedElement();
  if (active === null) return true;
  // A column folded out of sight keeps its controls in the page without drawing them, and the browser may leave the
  // focus on one of them until it next redraws.
  if (!active.isConnected || active.getClientRects().length === 0) return true;
  return "originId" in request && document.getElementById(request.originId) === active;
};

/** Gives the focus to the first of the elements that is on the page and can take it; says whether one did. */
function focusFirstOf(ids: ReadonlyArray<string>): boolean {
  if (typeof document === "undefined") return false;
  for (const id of ids) {
    const element = document.getElementById(id);
    // A control out of sight takes no focus: the page keeps it where it is, and the next one is tried.
    if (element === null) continue;
    element.focus();
    if (document.activeElement === element) return true;
  }
  return false;
}

/** Whether a focus attempt took focus, declined because another visible control owns it, or found no mounted target yet. */
type FocusOutcome = "declined" | "focused" | "missing";

const attemptColumnFocus = (request: FocusRequest, ids: ReadonlyArray<string>): FocusOutcome => {
  if (!mayMoveFocus(request)) return "declined";
  return focusFirstOf(ids) ? "focused" : "missing";
};

/** Requests that a child column target already settled (focused or declined), so the host can clear them after commit. */
const settledRequests = new WeakSet<FocusRequest>();

/** Moves the focus for a gesture's request, when the gesture may, to the first of its elements; says whether it did. */
export const takeColumnFocus = (request: FocusRequest, ids: ReadonlyArray<string>): boolean =>
  attemptColumnFocus(request, ids) === "focused";

/**
 * Lets a column take the focus its host hands it after a gesture, at the first of its elements that is on the page.
 * It runs after every commit, because a request waits for its column and target to mount and is cleared once settled.
 */
export function useColumnFocusTarget(focus: FocusRequest | null, ids: ReadonlyArray<string> | null): void {
  useLayoutEffect(() => {
    if (focus === null || ids === null || settledRequests.has(focus)) return;
    if (attemptColumnFocus(focus, ids) !== "missing") settledRequests.add(focus);
  });
}

/** What an input types in before the columns take an Escape: a field, an editable, or the terminal's own surface. */
const typingOwners = "[contenteditable]:not([contenteditable='false']), [class*='xterm'], input, select, textarea";

/** What lies over the columns and closes with an Escape of its own: a menu, or a dialog in its own layer. */
const overlays = "[aria-modal='true'], [role='dialog'], [role='menu']";

/** Whether a key's target lies in what a selector names; the document itself, which has no elements under it, does not. */
const liesIn = (target: unknown, selector: string): boolean =>
  typeof target === "object" &&
  target !== null &&
  "closest" in target &&
  typeof target.closest === "function" &&
  target.closest(selector) !== null;

/** Whether a menu or a dialog is drawn over the columns, wherever the key itself was typed. */
const isOverlayOpen = (): boolean => {
  if (typeof document === "undefined") return false;
  const open = Array.from(document.querySelectorAll(overlays));
  return open.some((overlay) => overlay.getClientRects().length > 0);
};

/** What the page says of an Escape keydown, read from where it was typed and from what is drawn over the columns. */
const sightingOf = (event: KeyboardEvent): EscapeSighting => ({
  isOverlayOpen: liesIn(event.target, overlays) || isOverlayOpen(),
  isTaken: event.defaultPrevented,
  isTyping: liesIn(event.target, typingOwners),
});

/**
 * Ends an Expand on Escape, while one is on and the columns show (CHG-0957). The listener sits on the document in the
 * bubble phase, so an input, a menu or the terminal hears the key first, and it takes only an Escape that none of them
 * owns; with no Expand to end the columns leave the key alone.
 */
export function useColumnEscape(isActive: boolean, onEscape: () => void): void {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    if (!isActive || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !isEscapeForColumns(sightingOf(event))) return;
      // Taken, so that a listener later on the page does not act on the same key.
      event.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isActive]);
}

/** What the column host tells of its state, for the focus to follow its gestures. */
export type ColumnFocusInput = {
  /** The column that has all the room, or null: Escape and Shrink end it and send the focus to its Expand button. */
  readonly expanded: ColumnKind | null;
  /** Whether the columns are in view: a parked host neither hears Escape nor moves a focus. */
  readonly isActive: boolean;
  /** Reads the notches on the shown columns' edges after each commit, which say what brings an away column back. */
  readonly notchIds: () => ReadonlyArray<string>;
  /** Ends the Expand, as the columns' state settles it. */
  readonly onEndExpand: () => void;
  /** The columns shown, from the left. */
  readonly shown: ReadonlyArray<ColumnKind>;
};

/** How the host's gestures move the focus, and what each column is asked of it. */
export type ColumnFocusControls = {
  /** Ends the Expand as Shrink does: the focus goes to the Expand button of the column that had all the room. */
  readonly endExpand: () => void;
  /** The request a column is to act on, or null when it is another's. */
  readonly focusFor: (column: ColumnKind) => FocusRequest | null;
  /** Makes a gesture: asks where the focus goes, then redraws the columns for it. */
  readonly gesture: (request: FocusRequest, act: () => void) => void;
};

/** Keeps the focus through the columns' gestures, and ends an Expand on Escape (realm-workspaces, task 63). */
export function useColumnFocus({ expanded, isActive, notchIds, onEndExpand }: ColumnFocusInput): ColumnFocusControls {
  const [request, setRequest] = useState<FocusRequest | null>(null);
  const gesture = useCallback((next: FocusRequest, act: () => void) => {
    setRequest(next);
    act();
  }, []);

  // Shrink and Escape end an Expand; the focus goes to the Expand button of the column that had all the room, which
  // Escape sends it to wherever it rested.
  const latest = useRef({ expanded, onEndExpand });
  latest.current = { expanded, onEndExpand };
  const endExpand = useCallback(() => {
    if (latest.current.expanded === null) return;
    gesture({ isForced: true, target: { expand: latest.current.expanded } }, latest.current.onEndExpand);
  }, [gesture]);
  // The columns listen for Escape only with an Expand to end.
  useColumnEscape(isActive && expanded !== null, () => {
    const column = latest.current.expanded;
    if (column === null) return;
    gesture({ isForced: true, target: { expand: column } }, latest.current.onEndExpand);
  });

  // After each commit the gesture's result is on the page: an element the host draws takes the focus here. A quest or
  // errand column takes its own place in its effect, which ran before this; its request ends once the column shows, and
  // waits while the column is still away, as a quest the New quest notch started does until it opens.
  useLayoutEffect(() => {
    if (request === null) return;
    const { target } = request;
    const settled = "returnOf" in target ? returnFocusOf(target.returnOf, notchIds()) : target;
    const ids = hostFocusIdsOf(settled);
    if (ids !== null) {
      takeColumnFocus(request, ids);
      setRequest(null);
      return;
    }
    if (settled === null || settledRequests.has(request)) setRequest(null);
  });

  const focusFor = useCallback((column: ColumnKind): FocusRequest | null => focusForColumn(request, column), [request]);
  return { endExpand, focusFor, gesture };
}
