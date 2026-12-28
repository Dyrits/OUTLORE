// The stage of the wide window (realm-workspaces, CHG-1088): the Outpost's channel, and one panel on the right for its
// quests. These rules are pure: what the panel shows, how wide it is, and whether the sidebar is docked beside them.

import type { ThreadId } from "@outlore/contracts";
import { dockFrom } from "../../foundation/windowWidths";

/** What the panel's Quests tab shows: the list of quests, the open quest, or an errand of it. */
export type PanelView = "errand" | "list" | "quest";

/** The least width of the channel and of the panel, in points. */
export const minPaneWidth = 380;
/** The least width of a docked sidebar, in points. */
export const minDockedSidebarWidth = 240;
/** The least gap between panels when the owner chose one, in points. */
export const minGap = 4;
/** The widest the panel opens before the owner drags it, in points. */
const openSideWidth = 760;
/** The share of the room the panel opens at, between its least and widest. */
const openSideShare = 0.48;

/**
 * What the Quests tab shows for what the window has open. The quest's own thread is no errand, whatever named it, and
 * until it is known no thread reads as one.
 */
export function panelViewOf({
  missionId,
  openThread,
  topThreadId,
}: {
  readonly missionId: string | null;
  readonly openThread: ThreadId | null;
  readonly topThreadId: ThreadId | null;
}): PanelView {
  if (missionId === null) return "list";
  if (openThread !== null && topThreadId !== null && openThread !== topThreadId) return "errand";
  return "quest";
}

/** Whether a quest or an errand in this state waits on the owner. */
export const needsOwner = (state: string): boolean => state === "Attention" || state === "Failed";

/** How many errands of a quest wait on the owner: each by its own state, not by that of an errand beneath it. */
export const needingErrandCountOf = (
  threads: ReadonlyArray<{
    readonly isArchived?: boolean | undefined;
    readonly parentId: string | null;
    readonly state: string;
  }>,
): number =>
  threads.filter((thread) => thread.parentId !== null && thread.isArchived !== true && needsOwner(thread.state)).length;

/** What the window asked of the stage so far: the counts of what it opened, and its last request for the channel. */
export type StageAsks = {
  readonly channelRequest: object | null;
  readonly errandOpenCount: number;
  readonly openCount: number;
};

/**
 * What changed in what the window asks. A quest or an errand opened brings the panel on it; closing a quest only resets
 * its counts, which opens nothing. A new request for the channel gives it back its room.
 */
export const changesOf = (before: StageAsks, now: StageAsks, isQuestOpen: boolean) => ({
  isChannelAsked: now.channelRequest !== null && before.channelRequest !== now.channelRequest,
  isOpening: isQuestOpen && (before.openCount !== now.openCount || before.errandOpenCount !== now.errandOpenCount),
});

/** The thread whose conversation is in sight in the panel, which is the only one read; null when none is. */
export const shownThreadOf = ({
  isConversationShown,
  openThread,
  topThreadId,
  view,
}: {
  readonly isConversationShown: boolean;
  readonly openThread: ThreadId | null;
  readonly topThreadId: ThreadId | null;
  readonly view: PanelView;
}): ThreadId | null => {
  if (!isConversationShown || view === "list") return null;
  return view === "errand" ? openThread : topThreadId;
};

/** What the room around the stage depends on: the window and the sidebar's choices. */
export type StageFrameInput = {
  /** False when the owner hid the sidebar or chose the overlay. */
  readonly isSidebarShownDocked: boolean;
  /** The chosen gap between Islands; 0 in the Flat layout. */
  readonly islandGap: number;
  /** The owner's chosen sidebar width, in points. */
  readonly sidebarWidth: number;
  readonly windowWidth: number;
};

/** The room around the stage: whether the sidebar stands docked beside it, its width, and the gap between panels. */
export type StageFrame = {
  readonly gap: number;
  readonly isDocked: boolean;
  /** The docked sidebar's width; 0 when it is not docked. */
  readonly sidebarWidth: number;
};

/** The gaps across the window: before the channel, between it and the panel and after it, and one beside a docked sidebar. */
/** The gaps the window's frame keeps around the stage, at the chosen width: its two sides, and one beside the sidebar. */
const outerGapsOf = (isDocked: boolean, islandGap: number): number => islandGap * (isDocked ? 3 : 2);

/**
 * The frame around the stage: the sidebar docked from its width when the owner shows it, held so that the conversation
 * and the panel keep their least width, and the chosen gap, which yields before they do. The room is counted as if the
 * panel stood, so opening it never moves the sidebar.
 */
export function stageFrameOf({ isSidebarShownDocked, islandGap, sidebarWidth, windowWidth }: StageFrameInput) {
  const isDocked = windowWidth >= dockFrom && isSidebarShownDocked;
  const outer = outerGapsOf(isDocked, islandGap);
  const leastGap = islandGap === 0 ? 0 : minGap;
  const docked = isDocked
    ? Math.max(minDockedSidebarWidth, Math.min(sidebarWidth, windowWidth - 2 * minPaneWidth - outer - leastGap))
    : 0;
  // Only the gap between the two panes is the stage's own to narrow.
  const fitting = Math.floor(windowWidth - docked - 2 * minPaneWidth - outer);
  const gap = islandGap === 0 ? 0 : Math.max(minGap, Math.min(islandGap, fitting));
  return { gap, isDocked, sidebarWidth: docked } satisfies StageFrame;
}

/** The room the conversation and the panel share: the window less the docked sidebar and the gaps. */
export const stageRoomOf = (
  { gap, isDocked, sidebarWidth }: StageFrame,
  windowWidth: number,
  islandGap: number,
): number => windowWidth - sidebarWidth - outerGapsOf(isDocked, islandGap) - gap;

/** What the window had asked to be opened when a stage last stood in it. */
export type Openings = { readonly errandOpenCount: number; readonly openCount: number };

/**
 * Whether the panel shows as a stage appears. A quest opened since the last stage stood shows, whatever the owner had
 * hidden; a stage that only comes back, as when a narrow window is made wide again, leaves the panel as it was.
 */
export function isPanelShownOnArrival({
  before,
  isHidden,
  isQuestOpen,
  now,
}: {
  readonly before: Openings | null;
  readonly isHidden: boolean;
  readonly isQuestOpen: boolean;
  readonly now: Openings;
}): boolean {
  const hasNewOpening =
    before === null || before.openCount !== now.openCount || before.errandOpenCount !== now.errandOpenCount;
  return !isHidden || (isQuestOpen && hasNewOpening);
}

/** The panel's width: the one the owner dragged it to, or a share of the room, never squeezing either side. */
export function sideWidthOf({ chosen, room }: { readonly chosen: number | null; readonly room: number }): number {
  const opened = Math.min(openSideWidth, Math.round(room * openSideShare));
  return Math.max(minPaneWidth, Math.min(chosen ?? opened, room - minPaneWidth));
}
