import type { MessageId, ThreadSummary } from "@outlore/contracts";
import { createContext, useContext } from "react";

// Reply and the errand anchor (conversation panes): a message of a main conversation can be replied to, which opens an
// empty quest in the Chronicle or an empty errand beneath a quest, hung from the message and opened at once. Its own
// composer takes the first message. An errand's own conversation offers no Reply.

/** How a conversation's messages are replied to: which message, and its text for the quote. */
export type RepliesApi = { readonly start: (message: { id: MessageId; text: string }) => void };

/**
 * Whether a conversation offers Reply on its messages (0.3.1 design, CHG-0954): a quest's own conversation only — an
 * errand's pane and a Ritual's own conversation have none — and in a window with no sidebar, which already offers the
 * way to point the quest at a message. The channel keeps its own Reply whatever the window shows.
 */
export const canReplyOf = (
  thread: Pick<ThreadSummary, "parentId">,
  canTakeTurns: boolean,
  hasSidebar: boolean,
): boolean => thread.parentId === null && canTakeTurns && !hasSidebar;

/** Offered where a Reply starts something — the Chronicle and a quest's own conversation; absent in an errand's pane. */
const RepliesContext = createContext<RepliesApi | null>(null);
export const RepliesProvider = RepliesContext.Provider;
export const useReplies = () => useContext(RepliesContext);
