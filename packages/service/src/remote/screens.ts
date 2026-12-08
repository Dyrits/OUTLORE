import type { ClientFrame, RequestSource, ServerFrame } from "@outlore/contracts";
import type { Effect } from "effect";
import type { SessionSend, Sessions } from "../core/index.ts";
import { answerText, type Handle } from "./frames.ts";

/** Why a watch session's request other than WatchRealms is refused. */
const watchOnlyMessage = "A watching link can only watch.";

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
 * watcher by any path, the answer to a request it asked before it watched included.
 */
export const openScreen = (options: {
  readonly handle: Handle;
  readonly send: SessionSend;
  readonly sessions: Sessions["Service"];
  readonly source: RequestSource;
}): Screen => {
  let isWatching = false;
  let isRemoved = false;
  // The requests a watch session asked since it started watching, whose one answer may still reach it.
  const answerable = new Set<string>();
  const send: SessionSend = (frame: ServerFrame) => {
    if (isRemoved) return;
    if (!isWatching) {
      options.send(frame);
      return;
    }
    const isOwnAnswer = (frame._tag === "Success" || frame._tag === "Failure") && answerable.delete(frame.id);
    if (frame._tag === "RealmWatch" || isOwnAnswer) options.send(frame);
  };
  const remove = options.sessions.add(send, options.source.deviceId ?? null);
  const admit = (frame: ClientFrame) => {
    if (frame.request._tag === "WatchRealms") {
      answerable.add(frame.id);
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
