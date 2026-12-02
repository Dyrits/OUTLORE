import type { ReactNode } from "react";

// Dragging a conversation from a list to a pane's edge. Only the web build (the desktop window and a browser) can drag;
// other builds draw the row as it is and split from the pane menu.

/** What a dragged conversation carries: its quest and its thread, under this type. */
export const conversationDragType = "application/x-outlore-conversation";

/** The conversation a drag carries: the thread to show, and the quest that holds it when the row knows it. */
export type DraggedConversation = { readonly missionId: string | null; readonly threadId: string };

/** A row of a list that can be picked up as a conversation. */
export type ConversationDragSourceProps = {
  readonly children: ReactNode;
  /** The quest that holds the conversation, or null where the row stands in that quest's own panes. */
  readonly missionId: string | null;
  /** The conversation's thread: an errand's, or a quest's top thread. */
  readonly threadId: string;
};

/** The text a drag carries for a conversation: the quest (empty when unknown) and the thread, on two lines. */
export const conversationPayloadOf = ({ missionId, threadId }: DraggedConversation): string =>
  `${missionId ?? ""}\n${threadId}`;

/** The conversation a payload names, or null when it is no conversation's. */
export const conversationOfPayload = (payload: string): DraggedConversation | null => {
  const [missionId = "", threadId = ""] = payload.split("\n");
  return threadId === "" ? null : { missionId: missionId === "" ? null : missionId, threadId };
};

/** Whether a drag in progress carries a conversation, read from the types its data transfer lists. */
export const dragCarriesConversation = (types: ReadonlyArray<string>): boolean => types.includes(conversationDragType);
