import { it } from "@effect/vitest";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { describe, expect, vi } from "vitest";
import { connectClient as clientEffect } from "../src/client.ts";
import { connectHost as hostEffect } from "../src/hostConnection.ts";
import { keepAlive, watchKeepAliveMillis } from "../src/keepAlive.ts";
import { closedLocally, opened, serve } from "./fixtures/stubRelay.ts";
import { room } from "./fixtures/wsClient.ts";

describe("keeping a connection alive", () => {
  const claim = new Uint8Array(32).fill(7);
  const pingsOf = (pings: string[], count: number) =>
    Effect.promise(() => vi.waitFor(() => expect(pings).toHaveLength(count)));

  it.effect("pings the relay every 25 seconds while the connection is open, as a host", () =>
    Effect.gen(function* () {
      const pings: string[] = [];
      const relayOrigin = yield* Effect.promise(() =>
        serve((socket) =>
          socket.on("message", (data) => {
            pings.push(data.toString());
            if (data.toString() === "ping") socket.send("pong");
          }),
        ),
      );
      yield* hostEffect({ claim, relayOrigin, room });
      yield* TestClock.adjust(24_999);
      yield* Effect.promise(() => new Promise((resolve) => setImmediate(resolve)));
      expect(pings).toEqual([]);
      yield* TestClock.adjust(1);
      yield* pingsOf(pings, 1);
      // Let the pong reach the client before advancing to the next scheduled ping.
      yield* Effect.promise(() => new Promise((resolve) => setImmediate(resolve)));
      yield* TestClock.adjust(25_000);
      yield* pingsOf(pings, 2);
      expect(pings).toEqual(["ping", "ping"]);
    }),
  );

  it.effect("closes a half-open socket after a scheduled ping receives no pong, on both host and client", () =>
    Effect.gen(function* () {
      const relayOrigin = yield* Effect.promise(() => serve(() => {}));
      const host = yield* hostEffect({ claim, relayOrigin, room });
      const client = yield* clientEffect({ relayOrigin, room });
      let hostClosed = 0;
      let clientClosed = 0;
      host.onClose(() => {
        hostClosed += 1;
      });
      client.carrier.onClose(() => {
        clientClosed += 1;
      });
      yield* TestClock.adjust(34_999);
      expect(hostClosed).toBe(0);
      expect(clientClosed).toBe(0);
      yield* TestClock.adjust(1);
      expect(hostClosed).toBe(1);
      expect(clientClosed).toBe(1);
      expect(client.closeCode()).toBe(1006);
    }),
  );

  it.effect("closes a half-open socket when ping receives no pong, and probes immediately on demand", () =>
    Effect.gen(function* () {
      const pings: string[] = [];
      const relayOrigin = yield* Effect.promise(() =>
        serve((socket) => socket.on("message", (data) => pings.push(data.toString()))),
      );
      const connection = yield* clientEffect({ relayOrigin, room });
      let closed = 0;
      connection.carrier.onClose(() => {
        closed += 1;
      });
      connection.probe();
      yield* pingsOf(pings, 1);
      yield* TestClock.adjust(4_999);
      expect(closed).toBe(0);
      yield* TestClock.adjust(1);
      expect(closed).toBe(1);
      expect(connection.closeCode()).toBe(1006);
    }),
  );

  it.effect("fails with unreachable and closes when the WebSocket handshake stalls", () =>
    Effect.gen(function* () {
      let closed = 0;
      class FakeStalledSocket {
        static readonly OPEN = 1;
        static readonly CLOSED = 3;
        readyState = 0;
        binaryType = "arraybuffer";
        addEventListener() {}
        close() {
          closed += 1;
          this.readyState = 3;
        }
        send() {}
      }
      vi.stubGlobal("WebSocket", FakeStalledSocket);
      const connecting = yield* Effect.forkChild(
        Effect.flip(clientEffect({ relayOrigin: "https://relay.example", room })),
      );
      yield* TestClock.adjust(9_999);
      expect(connecting.pollUnsafe()).toBeUndefined();
      yield* TestClock.adjust(1);
      expect(yield* Fiber.join(connecting)).toMatchObject({ kind: "unreachable" });
      expect(closed).toBe(1);
    }),
  );

  it.effect("pings as a client too, and stops once the connection closed", () =>
    Effect.gen(function* () {
      const pings: string[] = [];
      const relayOrigin = yield* Effect.promise(() =>
        serve((socket) => socket.on("message", (data) => pings.push(data.toString()))),
      );
      const connection = yield* clientEffect({ relayOrigin, room });
      yield* TestClock.adjust(25_000);
      yield* pingsOf(pings, 1);
      const closed = closedLocally(opened[0]);
      connection.carrier.close();
      yield* Effect.promise(() => closed);
      yield* TestClock.adjust(100_000);
      yield* Effect.promise(() => new Promise((resolve) => setImmediate(resolve)));
      expect(pings).toEqual(["ping"]);
    }),
  );

  it.effect("pings a watch link every 120 s, not every 25 s", () =>
    Effect.gen(function* () {
      const pings: string[] = [];
      const relayOrigin = yield* Effect.promise(() =>
        serve((socket) =>
          socket.on("message", (data) => {
            pings.push(data.toString());
            socket.send("pong");
          }),
        ),
      );
      const connection = yield* clientEffect({ keepAliveMillis: watchKeepAliveMillis, relayOrigin, room });
      yield* TestClock.adjust(25_000);
      yield* TestClock.adjust(94_999);
      yield* Effect.promise(() => new Promise((resolve) => setImmediate(resolve)));
      expect(pings).toEqual([]);
      yield* TestClock.adjust(1);
      yield* pingsOf(pings, 1);
      yield* TestClock.adjust(120_000);
      yield* pingsOf(pings, 2);
      connection.carrier.close();
    }),
  );

  it.effect("ends at once for a socket that is already closed, instead of waiting for a close it missed", () =>
    Effect.gen(function* () {
      const pings: string[] = [];
      const closedSocket = {
        addEventListener: () => {},
        readyState: WebSocket.CLOSED,
        send: (text: string) => void pings.push(text),
      };
      const keeping = yield* Effect.forkChild(keepAlive(closedSocket), { startImmediately: true });
      expect(keeping.pollUnsafe()).toBeDefined();
      yield* Fiber.join(keeping);
      yield* TestClock.adjust(100_000);
      expect(pings).toEqual([]);
    }),
  );
});
