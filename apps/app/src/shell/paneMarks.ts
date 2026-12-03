import { type Arrangement, canDropOnEdgeOf, type FoldedNotches, type PaneSlot } from "./arrangement";
import type { PaneControls } from "./paneChrome";
import { channelId, starterId } from "./paneIds";
import { movableEdgesOf } from "./paneMoves";

/** What one pane's header offers, from the tree's room for a split and the state of the quest. */
export const paneControlsOf = (
  paneId: string,
  {
    arrangement,
    canStartErrand,
    slots,
    ...shared
  }: Omit<PaneControls, "canSplitDown" | "canSplitRight" | "movableEdges"> & {
    arrangement: Arrangement | null;
    /** Whether the open quest takes errands of the owner's: a Ritual's runs are its only ones. */
    canStartErrand: boolean;
    /** The panes shown now, which a move from the menu goes between. */
    slots: ReadonlyArray<PaneSlot>;
  },
): PaneControls => ({
  ...shared,
  canSplitDown: canStartErrand && canDropOnEdgeOf(arrangement, starterId, paneId, "bottom"),
  canSplitRight: canStartErrand && canDropOnEdgeOf(arrangement, starterId, paneId, "right"),
  movableEdges: movableEdgesOf(arrangement, slots, paneId),
});

/** The shown panes that end a row, reaching the right edge of them all: each carries the controls for its children. */
export const rowEndPaneIdsOf = (slots: ReadonlyArray<PaneSlot>): ReadonlySet<string> => {
  const rightEdge = Math.max(0, ...slots.map((slot) => slot.x + slot.width));
  // Layout widths are fractions of pixels, so panes ending at one edge can differ by a rounding error.
  return new Set(slots.filter((slot) => rightEdge - (slot.x + slot.width) < 0.5).map((slot) => slot.paneId));
};

/**
 * The folded panes' notches, with the channel's on the first pane's left edge while a quest's tree leaves it out: a
 * folded channel takes no column of the four, and stays one press away.
 */
export const notchesWithChannelOf = (
  notches: ReadonlyArray<FoldedNotches>,
  { firstShownPaneId, isChannelAway }: { firstShownPaneId: string | undefined; isChannelAway: boolean },
): ReadonlyArray<FoldedNotches> =>
  !isChannelAway || firstShownPaneId === undefined
    ? notches
    : [{ anchorPaneId: firstShownPaneId, paneIds: [channelId], side: "left" }, ...notches];
