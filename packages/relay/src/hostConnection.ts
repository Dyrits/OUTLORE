import { encodeBase64Url } from "@outlore/channel/base64url";
import { Effect } from "effect";
import { createKeepAlive } from "./keepAlive.ts";
import { clientIdBytes, hostFrame, readClosingFrame, relayFrame } from "./roomFrames.ts";
import { claimProtocolOf, relayProtocol } from "./route.ts";
import { bytesOf, open, socketUrl } from "./socket.ts";

// The relay as a host sees it: one connection that hears from its clients by their identifiers. Isomorphic: the
// standard WebSocket only.

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const unhex = (text: string) => Uint8Array.from(text.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

/** A host's connection to its room. */
export interface HostConnection {
  /** Ends the connection; every client of the room is closed by the relay. */
  close(): void;
  /** Closes one client's connection. */
  closeClient(clientId: string): void;
  /** Whether the claim went in the address because the relay is of an earlier release (see `legacyClaimUntil`). */
  readonly isUsingLegacyClaim: boolean;
  /** Runs when a client's frame arrives. */
  onClientData(listener: (clientId: string, data: Uint8Array) => void): void;
  /** Runs when a client connects to the room. */
  onClientJoined(listener: (clientId: string) => void): void;
  /** Runs when a client leaves. */
  onClientLeft(listener: (clientId: string) => void): void;
  /** Runs once when the connection ends, with the relay's close code (1006 when it dropped without one). */
  onClose(listener: (code: number, reason: string) => void): void;
  /** Sends an immediate ping to detect a half-open socket without waiting for the next scheduled keep-alive. */
  probe(): void;
  sendToClient(clientId: string, data: Uint8Array): void;
}

/** The host's side of an open socket. */
const hostConnectionOf = (socket: WebSocket, isUsingLegacyClaim: boolean) => {
  const joined: Array<(clientId: string) => void> = [];
  const left: Array<(clientId: string) => void> = [];
  const data: Array<(clientId: string, data: Uint8Array) => void> = [];
  const closed: Array<(code: number, reason: string) => void> = [];
  let ended: { code: number; reason: string } | null = null;

  // The relay's closing frame says why it is about to close; acting on it does not wait for the close itself.
  const end = (code: number, reason: string) => {
    if (ended !== null) return;
    ended = { code, reason };
    for (const listener of closed) listener(code, reason);
  };
  const alive = createKeepAlive(socket, () => end(1006, "keepalive timeout"));

  socket.addEventListener("message", (event) => {
    if (typeof event.data === "string") {
      const closing = readClosingFrame(event.data);
      if (closing !== null) {
        end(closing.code, closing.reason);
        socket.close();
      }
      return;
    }
    const frame = bytesOf(event.data);
    if (frame === null || frame.length < 1 + clientIdBytes) return;
    const clientId = hex(frame.subarray(1, 1 + clientIdBytes));
    if (frame[0] === relayFrame.forward)
      for (const listener of data) listener(clientId, frame.subarray(1 + clientIdBytes));
    else if (frame[0] === relayFrame.joined) for (const listener of joined) listener(clientId);
    else if (frame[0] === relayFrame.left) for (const listener of left) listener(clientId);
  });
  socket.addEventListener("close", (event) => end(event.code, event.reason));

  const framed = (type: number, clientId: string, payload: Uint8Array) => {
    const frame = new Uint8Array(1 + clientIdBytes + payload.length);
    frame[0] = type;
    frame.set(unhex(clientId), 1);
    frame.set(payload, 1 + clientIdBytes);
    return frame;
  };
  const send = (frame: Uint8Array) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(frame);
  };

  const connection: HostConnection = {
    close: () => socket.close(1000, "host closed"),
    closeClient: (clientId) => send(framed(hostFrame.disconnect, clientId, new Uint8Array(0))),
    isUsingLegacyClaim,
    onClientData: (listener) => void data.push(listener),
    onClientJoined: (listener) => void joined.push(listener),
    onClientLeft: (listener) => void left.push(listener),
    onClose: (listener) => {
      if (ended !== null) listener(ended.code, ended.reason);
      else closed.push(listener);
    },
    probe: alive.probe,
    sendToClient: (clientId, payload) => send(framed(hostFrame.forward, clientId, payload)),
  };
  return { connection, keepAliveEffect: alive.effect };
};

/**
 * Connects as the host of `room`, claiming it with `claim` (the first claim keeps the room); an unreachable relay is
 * the typed failure. The claim travels in the WebSocket subprotocols, not in the address. With `shouldFallBackToLegacyClaim`, any
 * failure of that first try is followed by a second one with the claim in the address, as earlier hosts sent it; the
 * caller must therefore set it only when it has reason to think the relay is of an earlier release (the service does,
 * in `mayFallBackToLegacyClaim`). It is for the transition only (see `legacyClaimUntil`). The keep-alive runs until the
 * socket closes.
 */
export const connectHost = Effect.fnUntraced(function* (options: {
  claim: Uint8Array;
  shouldFallBackToLegacyClaim?: boolean;
  relayOrigin: string;
  room: string;
}) {
  const withSubprotocol = open(socketUrl(options.relayOrigin, options.room, { role: "host" }), [
    relayProtocol,
    claimProtocolOf(options.claim),
  ]).pipe(Effect.map((socket) => ({ isUsingLegacyClaim: false, socket })));
  const inAddress = open(
    socketUrl(options.relayOrigin, options.room, { claim: encodeBase64Url(options.claim), role: "host" }),
  ).pipe(Effect.map((socket) => ({ isUsingLegacyClaim: true, socket })));
  const { socket, isUsingLegacyClaim } = yield* options.shouldFallBackToLegacyClaim === true
    ? withSubprotocol.pipe(Effect.catch(() => inAddress))
    : withSubprotocol;
  const { connection, keepAliveEffect } = hostConnectionOf(socket, isUsingLegacyClaim);
  yield* Effect.forkDetach(keepAliveEffect);
  return connection;
});
