import { type Arrangement, canDropOnEdgeOf, type FoldedNotches } from "./arrangement";
import { channelId, starterId } from "./arrangement/paneIds";
import type { PaneControls } from "./paneChrome";

/** What one pane's header offers, from the tree's room for a split and the state of the quest. */
export const paneControlsOf = (
  paneId: string,
  {
    arrangement,
    canStartErrand,
    ...shared
  }: Omit<PaneControls, "canSplitDown" | "canSplitRight"> & {
    arrangement: Arrangement | null;
    /** Whether the open quest takes errands of the owner's: a Ritual's runs are its only ones. */
    canStartErrand: boolean;
  },
): PaneControls => ({
  ...shared,
  canSplitDown: canStartErrand && canDropOnEdgeOf(arrangement, starterId, paneId, "bottom"),
  canSplitRight: canStartErrand && canDropOnEdgeOf(arrangement, starterId, paneId, "right"),
});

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
