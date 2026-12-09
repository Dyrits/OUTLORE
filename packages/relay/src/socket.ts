import { Effect, Schema } from "effect";
import { openTimeoutMillis } from "./keepAlive.ts";

// Opening a WebSocket to a room of the relay, for a host and a client alike. Isomorphic: the standard WebSocket only.

/** The typed failure of reaching the relay. */
export class ConnectFailure extends Schema.TaggedError<ConnectFailure>()("ConnectFailure", {
  kind: Schema.Literal("unreachable"),
}) {}

/** The address of a room's socket, with the query that says who connects. */
export const socketUrl = (relayOrigin: string, room: string, query: Record<string, string>) => {
  const url = new URL(`/r/${room}`, relayOrigin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  return url.toString();
};

/** Opens the socket within `openTimeoutMillis`; an attempt that stalls or is interrupted before opening is closed. */
export const open = (url: string, protocols?: string[]) =>
  Effect.callback<WebSocket, ConnectFailure>((resume) => {
    let socket: WebSocket;
    try {
      socket = new WebSocket(url, protocols);
    } catch {
      resume(Effect.fail(new ConnectFailure({ kind: "unreachable" })));
      return;
    }
    let isSettled = false;
    const fail = () => {
      if (isSettled) return;
      isSettled = true;
      resume(Effect.fail(new ConnectFailure({ kind: "unreachable" })));
    };
    socket.binaryType = "arraybuffer";
    socket.addEventListener(
      "open",
      () => {
        if (isSettled) return;
        isSettled = true;
        resume(Effect.succeed(socket));
      },
      { once: true },
    );
    socket.addEventListener("error", fail, { once: true });
    socket.addEventListener("close", fail, { once: true });
    return Effect.sync(() => {
      if (socket.readyState !== WebSocket.OPEN) socket.close();
    });
  }).pipe(
    Effect.timeoutOrElse({
      duration: openTimeoutMillis,
      orElse: () => Effect.fail(new ConnectFailure({ kind: "unreachable" })),
    }),
  );

/** The bytes of a binary message, or null when it is not one. */
export const bytesOf = (data: unknown): Uint8Array | null =>
  data instanceof ArrayBuffer
    ? new Uint8Array(data)
    : ArrayBuffer.isView(data)
      ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      : null;
