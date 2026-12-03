import type { MissionSummary, ThreadSummary } from "@outlore/contracts";
import { outpostMarkOf } from "../foundation/outpostMark";
import type { DraggedConversation } from "../ui/conversationDragTypes";
import { type Arrangement, canDropOnEdgeOf, type DropEdge, type OpenResult, paneIdsOf } from "./arrangement";
import { childStatusOf } from "./childNotches";
import { inOutpostOf } from "./outpostRoster";
import { channelId, starterId } from "./paneIds";
import { type PaneMoveItem, paneMoveItemsOf } from "./paneMoves";
import { childPartsOf } from "./paneNotches";
import type { NotchPart } from "./paneStrip";

/** What one pane of a quest's tree holds: the outpost's channel, the errand starter, the quest, or an errand. */
export type PaneKind = "channel" | "starter" | "quest" | "errand";

/** The kinds of action the pane menu offers, each with its words. */
export type PaneMenuItem =
  | { readonly action: "split-down"; readonly label: "Split down" }
  | { readonly action: "split-right"; readonly label: "Split right" }
  | PaneMoveItem
  | { readonly action: "reopen-closed"; readonly label: "Reopen last closed pane" }
  | { readonly action: "pin"; readonly label: "Pin" }
  | { readonly action: "unpin"; readonly label: "Unpin" }
  | { readonly action: "close"; readonly label: "Close pane" };

/** What a pane needs of a thread of the quest. */
export type PaneThreadSummary = Pick<ThreadSummary, "id" | "isArchived" | "parentId" | "shownState" | "title">;

/** The names and states of a quest and its outpost, as the panes title and mark their panes. */
export type QuestPanesInfo = {
  readonly channel: { readonly id: string | null; readonly name: string };
  readonly mission: Pick<MissionSummary, "ritual" | "state" | "title"> | null;
  readonly missions: ReadonlyArray<MissionSummary>;
  readonly threads: ReadonlyArray<PaneThreadSummary>;
  readonly topThreadId: string;
};

/** What one pane holds, from its identifier and the quest's own thread. */
export const paneKindOf = (paneId: string, topThreadId: string): PaneKind => {
  if (paneId === channelId) return "channel";
  if (paneId === starterId) return "starter";
  return paneId === topThreadId ? "quest" : "errand";
};

/** The pane's words for the owner: the channel's name, the quest's title, the errand's title, or New errand. */
export const paneTitleOf = (paneId: string, info: QuestPanesInfo): string => {
  const kind = paneKindOf(paneId, info.topThreadId);
  if (kind === "channel") return info.channel.name;
  if (kind === "starter") return "New errand";
  if (kind === "quest") return info.mission?.title ?? "Quest";
  return info.threads.find((thread) => thread.id === paneId)?.title ?? "Errand";
};

/** How a folded pane's notch shows its pane: the channel by its quests, the quest and an errand by their own state. */
export const paneNotchOf = (
  paneId: string,
  info: QuestPanesInfo,
): Pick<NotchPart, "kind" | "state" | "title"> & { readonly isNew: boolean } => {
  const kind = paneKindOf(paneId, info.topThreadId);
  const title = paneTitleOf(paneId, info);
  if (kind === "channel")
    return {
      isNew: false,
      kind: info.channel.id === null ? "borderlands" : "outpost",
      state: outpostMarkOf(inOutpostOf(info.missions, info.channel.id, "Quest").map(({ state }) => state)),
      title,
    };
  if (kind === "starter") return { isNew: false, kind: "errand", state: null, title };
  if (kind === "quest")
    return {
      isNew: false,
      kind: info.mission?.ritual == null ? "quest" : "ritual",
      state: info.mission?.state ?? null,
      title,
    };
  return {
    isNew: false,
    kind: "errand",
    state: info.threads.find((thread) => thread.id === paneId)?.shownState ?? null,
    title,
  };
};

/** The items the pane menu offers a pane, by what the tree allows and what the quest has closed. */
export const paneMenuItemsOf = ({
  canSplitDown,
  canSplitRight,
  hasClosedPanes,
  movableEdges,
  paneKind,
  pinLabel,
}: {
  canSplitDown: boolean;
  canSplitRight: boolean;
  hasClosedPanes: boolean;
  /** The sides the pane can move toward. */
  movableEdges: ReadonlyArray<DropEdge>;
  paneKind: PaneKind;
  /** The label of the quest's Pin action, or null when the pane's menu leaves the quest's Pin out. */
  pinLabel: "Pin" | "Unpin" | null;
}): ReadonlyArray<PaneMenuItem> => {
  const close: PaneMenuItem = { action: "close", label: "Close pane" };
  const moves = paneMoveItemsOf(movableEdges);
  if (paneKind === "channel" || paneKind === "starter") return [...moves, close];
  const items: Array<PaneMenuItem> = [];
  if (canSplitRight) items.push({ action: "split-right", label: "Split right" });
  if (canSplitDown) items.push({ action: "split-down", label: "Split down" });
  items.push(...moves);
  if (hasClosedPanes) items.push({ action: "reopen-closed", label: "Reopen last closed pane" });
  if (pinLabel === "Pin") items.push({ action: "pin", label: pinLabel });
  if (pinLabel === "Unpin") items.push({ action: "unpin", label: pinLabel });
  return [...items, close];
};

/**
 * The panes a quest's thread list allows: its own thread, its errands that are not archived, the channel, the starter,
 * and the thread the owner has open, so an archived errand they ask for still shows.
 */
export const listedPaneIdsOf = (
  threads: ReadonlyArray<Pick<ThreadSummary, "id" | "isArchived">>,
  topThreadId: string,
  openThread: string | null,
): ReadonlyArray<string> => [
  channelId,
  starterId,
  topThreadId,
  ...threads
    .filter((thread) => thread.id !== topThreadId && (!thread.isArchived || thread.id === openThread))
    .map(({ id }) => id),
];

/**
 * The controls that start and list the children of the pane at the end of the row: the quests of the channel, or the
 * errands of the quest; an errand and the starter offer none.
 */
export const childControlsOf = (
  paneKind: PaneKind,
  info: Pick<QuestPanesInfo, "channel" | "missions" | "threads"> & { readonly isRitual: boolean },
  actions: {
    readonly openList: () => void;
    readonly startErrand: () => void;
    readonly startQuest: () => void;
  },
): ReadonlyArray<NotchPart> => {
  if (paneKind === "channel") {
    const state = childStatusOf(inOutpostOf(info.missions, info.channel.id, "Quest"));
    return childPartsOf("quest", state, actions.startQuest, actions.openList);
  }
  if (paneKind !== "quest") return [];
  const errands = info.threads.filter((thread) => thread.parentId !== null);
  const state = childStatusOf(errands.map(({ isArchived, shownState }) => ({ isArchived, state: shownState })));
  return childPartsOf("errand", state, info.isRitual ? null : actions.startErrand, actions.openList);
};

/**
 * The notice the owner gets when an open placed a pane by replacing the least recently used one (owner default D4),
 * or null when the pane opened into free space.
 */
export const replacedNoticeOf = (
  result: OpenResult,
  openedPaneId: string,
  titleOf: (paneId: string) => string,
): string | null =>
  result.replacedPaneId === null
    ? null
    : `Opened ${titleOf(openedPaneId)} in place of ${titleOf(result.replacedPaneId)}, the least recently used pane`;

/**
 * The edge of a pane a drop lands on: the side its point stands nearest as a share of the pane's size, so each edge takes
 * a quarter of the pane whatever its shape.
 */
export const dropEdgeOf = (
  x: number,
  y: number,
  rect: { readonly height: number; readonly width: number },
): DropEdge => {
  const width = rect.width > 0 ? rect.width : 1;
  const height = rect.height > 0 ? rect.height : 1;
  const distances = {
    bottom: 1 - y / height,
    left: x / width,
    right: 1 - x / width,
    top: y / height,
  } as const satisfies Record<DropEdge, number>;
  const ordered = ["left", "right", "top", "bottom"] as const;
  return ordered.reduce((best, edge) => (distances[edge] < distances[best] ? edge : best), ordered[0]);
};

/** The panes the quest shows that hold a conversation, in tree order: what the panes mark read. */
export const shownThreadIdsOf = (
  slots: ReadonlyArray<{ readonly paneId: string }>,
  topThreadId: string,
): ReadonlyArray<string> =>
  slots
    .map((slot) => slot.paneId)
    .filter((paneId) => {
      const kind = paneKindOf(paneId, topThreadId);
      return kind === "quest" || kind === "errand";
    });

/** What a conversation dropped from a list does to the open quest's panes. */
export type ConversationDrop =
  /** The dragged conversation is another quest's, whose panes are not the open quest's. */
  | "another-quest"
  /** Nothing to do: the panes are not known yet, or the pane was dropped on itself. */
  | "ignore"
  /** An open pane would pass the 4 columns or 2 rows at that edge, so it stays where it is. */
  | "no-room"
  /** A conversation not open yet has no room at that edge: it opens beside the target, by the rule for opening past 4x2. */
  | "open-beside"
  /** The pane moves to the edge, or the conversation takes the edge as a new pane. */
  | "place";

/** What dropping a dragged conversation on an edge of a pane asks of the open quest's panes. */
export const droppedConversationOf = ({
  arrangement,
  conversation,
  edge,
  openMissionId,
  targetPaneId,
}: {
  arrangement: Arrangement | null;
  conversation: DraggedConversation;
  edge: DropEdge;
  openMissionId: string | null;
  targetPaneId: string;
}): ConversationDrop => {
  const { missionId, threadId } = conversation;
  if (arrangement === null || threadId === targetPaneId) return "ignore";
  if (missionId !== openMissionId) return "another-quest";
  if (canDropOnEdgeOf(arrangement, threadId, targetPaneId, edge)) return "place";
  return paneIdsOf(arrangement).includes(threadId) ? "no-room" : "open-beside";
};
