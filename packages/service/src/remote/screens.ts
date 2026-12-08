import type { ClientFrame, RealmWatch, RequestSource, ServerFrame } from "@outlore/contracts";
import type { Effect } from "effect";
import type { SessionSend, Sessions } from "../core/index.ts";
import { answerText, type Handle } from "./frames.ts";

/** Why a watch session's request other than WatchRealms is refused. */
const watchOnlyMessage = "A watching link can only watch.";

/**
 * What one watch session was sent of the host's Realm cards, so that it gets each distinct view once: a RealmWatch frame
 * counted while its WatchRealms answer is on the way waits for that answer, and follows it only when it differs from
 * what the answer carried; a RealmWatch frame equal to the view it was last sent is dropped.
 */
const watchViewsOf = (deliver: SessionSend) => {
  const pending = new Set<string>();
  let lastText: string | null = null;
  let held: RealmWatch | null = null;
  const deliverView = (frame: RealmWatch) => {
    const text = JSON.stringify({ realms: frame.realms });
    if (text === lastText) return;
    lastText = text;
    deliver(frame);
  };
  return {
    /** Sends the answer to one of the session's requests, then the view held for it when it is a new one. */
    answer: (frame: Extract<ServerFrame, { _tag: "Failure" | "Success" }>) => {
      if (pending.delete(frame.id) && frame._tag === "Success") lastText = JSON.stringify(frame.value);
      deliver(frame);
      if (pending.size > 0 || held === null) return;
      const next = held;
      held = null;
      deliverView(next);
    },
    /** Notes a WatchRealms asked, whose answer is on its way. */
    ask: (id: string) => void pending.add(id),
    /** Sends a RealmWatch frame, or holds the latest one while a WatchRealms answer is on its way. */
    realmWatch: (frame: RealmWatch) => {
      if (pending.size > 0) held = frame;
      else deliverView(frame);
    },
  };
};

/** One connected screen as its connection serves it: how its text frames are answered, and how it leaves. */
export type Screen = {
  /** Answers one text frame from the screen. */
  readonly answer: (raw: string) => Effect.Effect<void>;
  /** Removes the screen from the registry; nothing is sent to it after. */
  readonly remove: () => void;
};

/**
 * Registers one connected screen, the owner's loopback window or a paired device's link whatever carries it, and gates
 * it (realm-workspaces, Batch 5, ADR 0034): a screen that asks WatchRealms becomes a watch session for good. From then
 * on every other request it makes is refused without reaching the service, and it is sent nothing but RealmWatch
 * frames and the answers to what it asked since. The gate sits on the screen's own `send`, so no frame reaches a
 * watcher by any path, the answer to a request it asked before it watched included. A screen that declared itself a
 * watch link when it opened (`isWatching`) is a watch session from the start: it is never a full screen, so it is sent
 * no reply being written and no Changed frame before it asks.
 */
export const openScreen = (options: {
  readonly handle: Handle;
  /** Whether the link declared itself a watch link when it opened. */
  readonly isWatching?: boolean;
  readonly send: SessionSend;
  readonly sessions: Sessions["Service"];
  readonly source: RequestSource;
}): Screen => {
  let isWatching = options.isWatching === true;
  let isRemoved = false;
  // The requests a watch session asked since it started watching, whose one answer may still reach it.
  const answerable = new Set<string>();
  const views = watchViewsOf((frame) => options.send(frame));
  const send: SessionSend = (frame: ServerFrame) => {
    if (isRemoved) return;
    if (!isWatching) {
      options.send(frame);
      return;
    }
    if (frame._tag === "RealmWatch") views.realmWatch(frame);
    else if ((frame._tag === "Success" || frame._tag === "Failure") && answerable.delete(frame.id)) views.answer(frame);
  };
  const remove = isWatching
    ? options.sessions.addWatcher(send)
    : options.sessions.add(send, options.source.deviceId ?? null);
  const admit = (frame: ClientFrame) => {
    if (frame.request._tag === "WatchRealms") {
      answerable.add(frame.id);
      views.ask(frame.id);
      if (!isWatching) {
        isWatching = true;
        options.sessions.watch(send);
      }
      return null;
    }
    if (!isWatching) return null;
    answerable.add(frame.id);
    return watchOnlyMessage;
  };
  return {
    answer: (raw) => answerText(options.handle, raw, send, options.source, admit),
    remove: () => {
      isRemoved = true;
      remove();
    },
  };
};
