import { createContext, useContext, useEffect, useRef, useState } from "react";
import { type Comment, type CommentStorage, readComments, rememberComments } from "./comments";

const commentListeners = new Map<string, Set<(comments: ReadonlyArray<Comment>) => void>>();
const composerFocusListeners = new Map<string, Set<() => void>>();

/** Publishes the committed list itself: storage is best-effort and may be missing or stale, so it is never reread here. */
const notifyComments = (threadId: string, comments: ReadonlyArray<Comment>) => {
  const listeners = commentListeners.get(threadId);
  if (listeners === undefined) return;
  for (const listener of listeners) listener(comments);
};

/** Registers a composer focus callback for one thread so comments added from another pane focus its message box. */
export const registerComposerFocus = (threadId: string, focus: () => void): (() => void) => {
  const listeners = composerFocusListeners.get(threadId) ?? new Set<() => void>();
  listeners.add(focus);
  composerFocusListeners.set(threadId, listeners);
  return () => {
    listeners.delete(focus);
    if (listeners.size === 0) composerFocusListeners.delete(threadId);
  };
};

/** Focuses every mounted composer registered for `threadId`. */
export const focusThreadComposer = (threadId: string) => {
  const listeners = composerFocusListeners.get(threadId);
  if (listeners === undefined) return;
  for (const focus of listeners) focus();
};

/** What a conversation offers for commenting on its messages, and the comments waiting to be sent. */
export type CommentsApi = {
  readonly add: (comment: Omit<Comment, "id">) => void;
  readonly clear: () => void;
  readonly countOf: (messageId: string) => number;
  readonly items: ReadonlyArray<Comment>;
  readonly remove: (id: string) => void;
  readonly update: (id: string, note: string) => void;
};

/** Absent where comments are not offered, such as in the Guildmaster's conversation; its messages then draw plain. */
const CommentsContext = createContext<CommentsApi | null>(null);
export const CommentsProvider = CommentsContext.Provider;
export const useComments = () => useContext(CommentsContext);

/** Reading `localStorage` can itself be refused, so a platform without it, or one that refuses, has none. */
const storageOf = (): CommentStorage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

const newCommentId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** A thread's pending comments, kept in the browser's storage until they are sent or removed. */
export function useThreadComments(threadId: string): CommentsApi {
  const [items, setItems] = useState<ReadonlyArray<Comment>>(() => readComments(storageOf(), threadId));
  // Several changes can land before a render; each builds on the latest list, not on the one its closure saw.
  const latest = useRef(items);
  useEffect(() => {
    const sync = (comments: ReadonlyArray<Comment>) => {
      latest.current = comments;
      setItems(comments);
    };
    // A thread change rereads storage once; after that the committed lists are authoritative.
    sync(readComments(storageOf(), threadId));
    const listeners = commentListeners.get(threadId) ?? new Set<(comments: ReadonlyArray<Comment>) => void>();
    listeners.add(sync);
    commentListeners.set(threadId, listeners);
    return () => {
      listeners.delete(sync);
      if (listeners.size === 0) commentListeners.delete(threadId);
    };
  }, [threadId]);
  const commit = (next: ReadonlyArray<Comment>) => {
    latest.current = next;
    setItems(next);
    rememberComments(storageOf(), threadId, next);
    notifyComments(threadId, next);
  };
  return {
    add: (comment) => {
      commit([...latest.current, { ...comment, id: newCommentId() }]);
      focusThreadComposer(threadId);
    },
    clear: () => commit([]),
    countOf: (messageId) => items.filter((comment) => comment.messageId === messageId).length,
    items,
    remove: (id) => commit(latest.current.filter((comment) => comment.id !== id)),
    update: (id, note) => commit(latest.current.map((comment) => (comment.id === id ? { ...comment, note } : comment))),
  };
}
