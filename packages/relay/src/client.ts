import type { Carrier } from "@outlore/channel";
import { Effect } from "effect";
import { createKeepAlive } from "./keepAlive.ts";
import { readClosingFrame } from "./roomFrames.ts";
import { bytesOf, open, socketUrl } from "./socket.ts";

// The relay as a client (a paired device) sees it: one connection that carries its own frames only. Isomorphic: the
// standard WebSocket only.

/** Whole messages between two peers, in order; the shape the secure channel asks of any carrier. */
export type RelayCarrier = Carrier;

/** A client's connection: the carrier for a secure channel, and why the relay closed it, if it did. */
export interface ClientConnection {
  readonly carrier: RelayCarrier;
  /** The relay's close code once the connection ended; null while it is open. */
  closeCode(): number | null;
  /** Sends an immediate ping to detect a half-open socket without waiting for the next scheduled keep-alive. */
  probe(): void;
}

/** The client's side of an open socket. */
const clientConnectionOf = (socket: WebSocket, keepAliveMillis: number | undefined) => {
  const messages: Array<(data: Uint8Array) => void> = [];
  const closed: Array<() => void> = [];
  const early: Uint8Array[] = [];
  let code: number | null = null;

  // The relay's closing frame says why it is about to close; acting on it does not wait for the close itself.
  const end = (endCode: number) => {
    if (code !== null) return;
    code = endCode;
    for (const listener of closed) listener();
  };
  const alive = createKeepAlive(socket, () => end(1006), keepAliveMillis);

  socket.addEventListener("message", (event) => {
    if (typeof event.data === "string") {
      const closing = readClosingFrame(event.data);
      if (closing !== null) {
        end(closing.code);
        socket.close();
      }
      return;
    }
    const frame = bytesOf(event.data);
    if (frame === null) return;
    if (messages.length === 0) early.push(frame);
    else for (const listener of messages) listener(frame);
  });
  socket.addEventListener("close", (event) => end(event.code));

  const connection: ClientConnection = {
    carrier: {
      close: () => socket.close(1000, "client closed"),
      onClose: (listener) => {
        if (code !== null) listener();
        else closed.push(listener);
      },
      onMessage: (listener) => {
        messages.push(listener);
        for (const frame of early.splice(0)) listener(frame);
      },
      send: (frame) => {
        if (socket.readyState === WebSocket.OPEN) socket.send(frame);
      },
    },
    closeCode: () => code,
    probe: alive.probe,
  };
  return { connection, keepAliveEffect: alive.effect };
};

/**
 * Connects to the host of `room` as a client; the relay closes it with `closeCodes.hostOffline` if no host is there.
 * An unreachable relay is the typed failure. The keep-alive runs until the socket closes, pinging every
 * `keepAliveMillis` (25 s unless a watch link asks for its slower pace).
 */
export const connectClient = Effect.fnUntraced(function* (options: {
  keepAliveMillis?: number;
  relayOrigin: string;
  room: string;
}) {
  const socket = yield* open(socketUrl(options.relayOrigin, options.room, { role: "client" }));
  const { connection, keepAliveEffect } = clientConnectionOf(socket, options.keepAliveMillis);
  yield* Effect.forkDetach(keepAliveEffect);
  return connection;
});
