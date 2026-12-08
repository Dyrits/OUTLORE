import { WebSocket, WebSocketServer } from "../../../packages/relay/node_modules/ws/wrapper.mjs";
import { relayProtocol } from "../../../packages/relay/src/route.ts";

// A pass-through in front of the local Node relay that notes every connection and message, which the relay itself does
// not count. What it notes going "toRelay" is what a Durable Object would receive.

/** One message seen on a connection. */
export type Message = {
  readonly at: number;
  readonly bytes: number;
  readonly connection: number;
  readonly direction: "toRelay" | "fromRelay";
  readonly kind: "text" | "binary";
  readonly role: string;
  /** The words of a text message, which are the relay's own (ping, pong, closing); never a frame's content. */
  readonly text: string | null;
};

/** One WebSocket to the relay, from its first byte to its close. */
export type Connection = {
  closeCode: number | null;
  closedAt: number | null;
  readonly id: number;
  readonly openedAt: number;
  readonly role: string;
};

const sendable = (code: number) => (code === 1005 || code === 1006 ? 1000 : code);

/** Listens on a free port and passes everything to the relay on `relayPort`. */
export const startCountingRelay = async (relayPort: number) => {
  const connections: Connection[] = [];
  const messages: Message[] = [];
  const server = new WebSocketServer({
    handleProtocols: (protocols: Set<string>) => (protocols.has(relayProtocol) ? relayProtocol : false),
    host: "127.0.0.1",
    port: 0,
  });
  await new Promise<void>((resolve) => server.on("listening", () => resolve()));

  server.on("connection", (down, request) => {
    const url = request.url ?? "/";
    const role = new URL(url, "http://relay").searchParams.get("role") ?? "unknown";
    const connection: Connection = {
      closeCode: null,
      closedAt: null,
      id: connections.length + 1,
      openedAt: Date.now(),
      role,
    };
    connections.push(connection);
    const protocols = (request.headers["sec-websocket-protocol"] ?? "")
      .split(",")
      .map((protocol) => protocol.trim())
      .filter((protocol) => protocol !== "");
    const up = new WebSocket(`ws://127.0.0.1:${relayPort}${url}`, protocols);
    const early: Array<{ readonly data: Buffer; readonly isBinary: boolean }> = [];

    const note = (direction: Message["direction"], data: Buffer, isBinary: boolean) =>
      messages.push({
        at: Date.now(),
        bytes: data.byteLength,
        connection: connection.id,
        direction,
        kind: isBinary ? "binary" : "text",
        role,
        text: isBinary ? null : data.toString(),
      });
    const ended = (code: number) => {
      if (connection.closedAt !== null) return;
      connection.closedAt = Date.now();
      connection.closeCode = code;
    };

    down.on("message", (data: Buffer, isBinary: boolean) => {
      note("toRelay", data, isBinary);
      if (up.readyState === WebSocket.OPEN) up.send(data, { binary: isBinary });
      else early.push({ data, isBinary });
    });
    up.on("open", () => {
      for (const { data, isBinary } of early.splice(0)) up.send(data, { binary: isBinary });
    });
    up.on("message", (data: Buffer, isBinary: boolean) => {
      note("fromRelay", data, isBinary);
      if (down.readyState === WebSocket.OPEN) down.send(data, { binary: isBinary });
    });
    down.on("close", (code: number) => {
      ended(code);
      up.close(1000);
    });
    up.on("close", (code: number) => {
      ended(code);
      down.close(sendable(code));
    });
    down.on("error", () => null);
    up.on("error", () => null);
  });

  const address = server.address();
  if (typeof address !== "object" || address === null) throw new Error("The counting relay has no port.");
  return {
    close: () => {
      for (const peer of server.clients) peer.terminate();
      server.close();
    },
    connections,
    messages,
    origin: `http://127.0.0.1:${address.port}`,
  };
};
