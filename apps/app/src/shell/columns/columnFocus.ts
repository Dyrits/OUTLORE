// Where the focus goes in the columns (realm-workspaces, task 63): after a fold, a close, a back, an opening, or an
// Expand that ends. The rules are the specification's "What is remembered, and the keyboard" (CHG-0957). Nothing here
// reads the page: useColumnFocus moves the focus, and each id names an element that one module draws.

import { listRowIdOf, listSearchIdOf, type PanelListName } from "../panelList";
import type { ColumnNotches } from "./columnNotches";
import type { ColumnKind, PanelKind } from "./columnPlan";

/** Where the focus starts in a column: at the first control of what it shows, or on the list row of what was just left open. */
export type ColumnFocus = { readonly place: "start" } | { readonly id: string; readonly place: "row" };

/** An element the host draws, which takes the focus by its id. */
export type FocusElement =
  | { readonly expand: ColumnKind }
  | { readonly notch: string }
  | { readonly panelButton: "quest" }
  | { readonly shrink: ColumnKind };

/** A column's own place: the column takes the focus where its content starts, or on the row of what was just left. */
export type FocusPlace = { readonly column: ColumnKind; readonly focus: ColumnFocus };

/**
 * Where a gesture leaves the focus once the columns have redrawn: an element the host draws, a column's own place, or
 * whatever brings a column back after it folded or closed, which only the notches shown then can say.
 */
export type FocusTarget = FocusElement | FocusPlace | { readonly returnOf: ColumnKind };

/**
 * A gesture's request for the focus, settled in the commit that applies the gesture. The focus moves when it rests on
 * nothing, or on a control the gesture took away; only a request with an origin also moves it from that control, and a
 * forced one moves it wherever it rests.
 */
export type FocusRequest =
  | { readonly target: FocusTarget }
  | { readonly isForced: true; readonly target: FocusTarget }
  | { readonly originId: string; readonly target: FocusTarget };

/** What the page says of an Escape keydown, which says whether the columns take it. */
export type EscapeSighting = {
  /** Whether a menu or a dialog is open over the columns. */
  readonly isOverlayOpen: boolean;
  /** Whether an earlier handler already took the key. */
  readonly isTaken: boolean;
  /** Whether an input (a composer, a search field) or the terminal has the focus. */
  readonly isTyping: boolean;
};

/**
 * Whether the columns take an Escape: they only end an Expand, and never with an Escape that an earlier handler, an
 * input, the terminal, a menu or a dialog owns (CHG-0957).
 */
export const isEscapeForColumns = (sighting: EscapeSighting): boolean =>
  !sighting.isTaken && !sighting.isTyping && !sighting.isOverlayOpen;

/** That the focus starts in a column: at the first control of what it shows. */
export const startFocus: ColumnFocus = { place: "start" };

/** That the focus rests on the list row of the quest or errand just left open. */
export const rowFocusOf = (id: string): ColumnFocus => ({ id, place: "row" });

/** The request when it is a column's own, else null: another column's, or one for an element the host draws. */
export const focusForColumn = (request: FocusRequest | null, column: ColumnKind): FocusRequest | null =>
  request !== null && "column" in request.target && request.target.column === column ? request : null;

/** The place a request asks of a column's content, or null when it asks an element the host draws. */
export const focusPlaceOf = (request: FocusRequest | null): ColumnFocus | null =>
  request !== null && "column" in request.target ? request.target.focus : null;

/** The frame of a column, which takes the focus when its content has nothing to take it yet. */
export const columnFrameIdOf = (column: ColumnKind): string => `column-${column}`;

/** The back arrow at the head of an open quest or errand. */
export const backIdOf = (column: PanelKind): string => `back-${column}`;

/** The Expand button in a column's head, which the focus returns to after Shrink or Escape. */
export const expandIdOf = (column: ColumnKind): string => `expand-${column}`;

/** The Shrink button in an expanded column's head, which takes focus when Expand removes its own button. */
export const shrinkIdOf = (column: ColumnKind): string => `shrink-${column}`;

/** The button that shows the quest panel, the channel's: the errand panel has none, its notches and an opened errand bring it back. */
export const panelButtonIdOf = (panel: "quest"): string => `panel-${panel}`;

/** The list a panel's column shows: the Outpost's quests, or the open quest's errands. */
const listNameOf = (panel: PanelKind): PanelListName => (panel === "errand" ? "errands" : "quests");

/** The notch an away column leaves on the next shown column, as columnNotchesOf names it. */
const ownNotchIdOf = (column: ColumnKind): string => `column-notch-${column}`;

/**
 * Where the focus goes after a column folds or closes: the first of its own notch, the list notch that brings the
 * panel back on its list, and the button that shows the panel, among the notch ids shown once it is away. The channel
 * has no list notch and no button: only its own notch brings it back. The errand panel has no button either, so the
 * focus rests on the channel's own notch while the channel is folded (its frame is hidden then), else on its frame.
 */
export function returnFocusOf(column: ColumnKind, notchIds: ReadonlyArray<string>): FocusElement | FocusPlace | null {
  const isShown = (id: string) => notchIds.includes(id);
  if (isShown(ownNotchIdOf(column))) return { notch: ownNotchIdOf(column) };
  if (column === "channel") return null;
  const listNotchId = `list:${listNameOf(column)}`;
  if (isShown(listNotchId)) return { notch: listNotchId };
  if (column === "quest") return { panelButton: column };
  return isShown(ownNotchIdOf("channel"))
    ? { notch: ownNotchIdOf("channel") }
    : { column: "channel", focus: startFocus };
}

/** The ids of the notches on the shown columns' edges, from the left column to the right. */
export const notchIdsOf = (
  notchesAt: (kind: ColumnKind) => ColumnNotches,
  shown: ReadonlyArray<ColumnKind>,
): ReadonlyArray<string> =>
  shown.flatMap((kind) => {
    const { left, right } = notchesAt(kind);
    return [...left, ...right].map((notch) => notch.id);
  });

/** The elements a panel list offers the focus: the row asked for, else its search field; the search field for a start. */
export const listFocusIdsOf = (listName: PanelListName, place: ColumnFocus): ReadonlyArray<string> =>
  place.place === "row" ? [listRowIdOf(listName, place.id), listSearchIdOf(listName)] : [listSearchIdOf(listName)];

/**
 * The elements a quest or errand column offers the focus: its back arrow when a quest or errand is open, else the
 * column's frame; its list's when it shows the list; the frame alone when it has nothing to show.
 */
export function columnFocusIdsOf(
  column: PanelKind,
  place: ColumnFocus,
  showing: "conversation" | "empty" | "list",
): ReadonlyArray<string> {
  const elements = {
    conversation: () => [backIdOf(column), columnFrameIdOf(column)],
    empty: () => [columnFrameIdOf(column)],
    list: () => listFocusIdsOf(listNameOf(column), place),
  } satisfies Record<"conversation" | "empty" | "list", () => ReadonlyArray<string>>;
  return elements[showing]();
}

/**
 * The elements the host itself gives the focus to for a target: the one named, or the channel column's frame. Null for
 * a quest or errand column's own place, which the column takes itself.
 */
export function hostFocusIdsOf(target: FocusElement | FocusPlace | null): ReadonlyArray<string> | null {
  if (target === null) return null;
  if ("expand" in target) return [expandIdOf(target.expand)];
  if ("notch" in target) return [target.notch];
  if ("panelButton" in target) return [panelButtonIdOf(target.panelButton)];
  if ("shrink" in target) return [shrinkIdOf(target.shrink), columnFrameIdOf(target.shrink)];
  return target.column === "channel" ? [columnFrameIdOf("channel")] : null;
}
