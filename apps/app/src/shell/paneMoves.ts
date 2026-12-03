import { type Arrangement, canDropOnEdgeOf, type DropEdge, type PaneSlot } from "./arrangement";

// Putting an open pane on another's edge, by a drag or without a pointer from the pane menu (CHG-0913).

const edges = ["left", "right", "top", "bottom"] as const satisfies ReadonlyArray<DropEdge>;

const moveItems = {
  bottom: { action: "move-down", label: "Move down" },
  left: { action: "move-left", label: "Move left" },
  right: { action: "move-right", label: "Move right" },
  top: { action: "move-up", label: "Move up" },
} as const satisfies Record<DropEdge, { readonly action: string; readonly label: string }>;

/** A pane menu's item that moves the pane toward one side. */
export type PaneMoveItem = (typeof moveItems)[DropEdge];

/** The pane menu's moves for the sides a pane can move toward, in the menu's order. */
export const paneMoveItemsOf = (movableEdges: ReadonlyArray<DropEdge>): ReadonlyArray<PaneMoveItem> =>
  edges.filter((edge) => movableEdges.includes(edge)).map((edge) => moveItems[edge]);

// Layout sizes are fractions of pixels, so two sides that meet can differ by a rounding error.
const tolerance = 0.5;

const isOverlapping = (start: number, length: number, otherStart: number, otherLength: number): boolean =>
  Math.min(start + length, otherStart + otherLength) - Math.max(start, otherStart) > tolerance;

const isInRowOf = (pane: PaneSlot, other: PaneSlot) => isOverlapping(pane.y, pane.height, other.y, other.height);
const isInColumnOf = (pane: PaneSlot, other: PaneSlot) => isOverlapping(pane.x, pane.width, other.x, other.width);

// For each side: whether another slot stands in the band that way, how far off it is (negative when it is not on that
// side), and the sides across it to look at when nothing is.
const sides = {
  bottom: {
    across: ["left", "right"],
    gapOf: (pane, other) => other.y - (pane.y + pane.height),
    isInBandOf: isInColumnOf,
  },
  left: { across: ["top", "bottom"], gapOf: (pane, other) => pane.x - (other.x + other.width), isInBandOf: isInRowOf },
  right: { across: ["top", "bottom"], gapOf: (pane, other) => other.x - (pane.x + pane.width), isInBandOf: isInRowOf },
  top: {
    across: ["left", "right"],
    gapOf: (pane, other) => pane.y - (other.y + other.height),
    isInBandOf: isInColumnOf,
  },
} as const satisfies Record<
  DropEdge,
  {
    readonly across: ReadonlyArray<DropEdge>;
    readonly gapOf: (pane: PaneSlot, other: PaneSlot) => number;
    readonly isInBandOf: (pane: PaneSlot, other: PaneSlot) => boolean;
  }
>;

const neighborsOf = (slots: ReadonlyArray<PaneSlot>, pane: PaneSlot, edge: DropEdge): ReadonlyArray<PaneSlot> => {
  const { gapOf, isInBandOf } = sides[edge];
  return slots
    .filter((other) => other.paneId !== pane.paneId && isInBandOf(pane, other) && gapOf(pane, other) >= -tolerance)
    .sort((current, next) => gapOf(pane, current) - gapOf(pane, next));
};

/**
 * The shown pane a move toward a side drops a pane on, on that same edge of it: the nearest one on that side, or with
 * none there the nearest one across the other way, which stacks or unstacks the two; null where no such drop fits.
 */
export const paneMoveTargetOf = (
  arrangement: Arrangement | null,
  slots: ReadonlyArray<PaneSlot>,
  paneId: string,
  edge: DropEdge,
): string | null => {
  const pane = slots.find((slot) => slot.paneId === paneId);
  if (pane === undefined) return null;
  const facing = neighborsOf(slots, pane, edge);
  const candidates = facing.length > 0 ? facing : sides[edge].across.flatMap((side) => neighborsOf(slots, pane, side));
  return candidates.find((other) => canDropOnEdgeOf(arrangement, paneId, other.paneId, edge))?.paneId ?? null;
};

/** The sides a pane can move toward, joined by spaces: one plain value, so an unchanged pane keeps still. */
export const movableEdgesOf = (
  arrangement: Arrangement | null,
  slots: ReadonlyArray<PaneSlot>,
  paneId: string,
): string => edges.filter((edge) => paneMoveTargetOf(arrangement, slots, paneId, edge) !== null).join(" ");

/** The sides named by the joined value of `movableEdgesOf`. */
export const listedEdgesOf = (movableEdges: string): ReadonlyArray<DropEdge> => {
  const named = movableEdges.split(" ");
  return edges.filter((edge) => named.includes(edge));
};

/**
 * Whether a dragged pane may be dropped among a quest's panes: one open already, or one the quest's list names, since a
 * drag from another window carries a pane of another quest.
 */
export const isDroppablePaneOf = (
  paneId: string,
  openPaneIds: ReadonlyArray<string>,
  allowedPaneIds: ReadonlyArray<string> | null,
): boolean => openPaneIds.includes(paneId) || (allowedPaneIds?.includes(paneId) ?? false);
