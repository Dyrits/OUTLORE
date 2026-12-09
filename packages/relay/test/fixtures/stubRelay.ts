import { Effect } from "effect";
import { afterEach, beforeEach, vi } from "vitest";
import { WebSocketServer } from "ws";
import { connectClient as clientEffect } from "../../src/client.ts";
import { connectHost as hostEffect } from "../../src/hostConnection.ts";

// The relay's client and host connections against a stand-in relay of `ws`, with the sockets they open kept so that a
// test can listen after them.

const resultOf = <Value>(effect: Effect.Effect<Value, { readonly kind: "unreachable" }>) =>
  Effect.runPromise(
    effect.pipe(
      Effect.match({
        onFailure: (error) => ({ kind: error.kind, ok: false as const }),
        onSuccess: (value) => ({ ok: true as const, value }),
      }),
    ),
  );
/** Connects as a client, settling with the connection or the failure. */
export const connectClient = (...args: Parameters<typeof clientEffect>) => resultOf(clientEffect(...args));
/** Connects as a host, settling with the connection or the failure. */
export const connectHost = (...args: Parameters<typeof hostEffect>) => resultOf(hostEffect(...args));

// A relay that says why it closes a connection, then keeps the connection open: a client that waits for the close
// would learn nothing (Node's own WebSocket waits about ten seconds for the connection to end), so it must act on the
// frame. This server never closes anything.
let server: WebSocketServer | null = null;
const sockets: import("ws").WebSocket[] = [];

/** Starts the stand-in relay with `onConnection` for each socket; its address. */
export const serve = async (
  onConnection: (socket: import("ws").WebSocket, request: import("node:http").IncomingMessage) => void,
  options: import("ws").ServerOptions = {},
) => {
  const created = new WebSocketServer({ host: "127.0.0.1", port: 0, ...options });
  server = created;
  created.on("connection", (socket, request) => {
    sockets.push(socket);
    socket.on("error", () => null);
    onConnection(socket, request);
  });
  await new Promise<void>((resolve) => created.once("listening", resolve));
  return `http://127.0.0.1:${(created.address() as { port: number }).port}`;
};

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.terminate();
  const closing = server;
  server = null;
  if (closing !== null) await new Promise<void>((resolve) => closing.close(() => resolve()));
});

// The sockets the code under test opened, so a test can listen to one after the code's own listeners: its listener then
// runs once the code has handled that event, with no waiting by the clock.
export const opened: WebSocket[] = [];
beforeEach(() => {
  const Standard = WebSocket;
  vi.stubGlobal(
    "WebSocket",
    class extends Standard {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        opened.push(this);
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  opened.length = 0;
});
/** Settles once the code under test closed `socket` itself. */
export const closedLocally = (socket: WebSocket | undefined) =>
  new Promise<void>((resolve) => {
    if (socket === undefined) throw new Error("no socket was opened");
    socket.addEventListener("close", () => resolve(), { once: true });
  });
