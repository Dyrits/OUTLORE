import { describe, expect, it } from "@effect/vitest";
import { Deferred, Effect } from "effect";
import type { BackgroundTask, TurnRequest } from "../../src/core/index.ts";
import {
  type HarnessConnection,
  type HarnessProtocol,
  makeHarnessProcesses,
  type PooledTurn,
  type ProcessSignals,
  type TurnEnd,
} from "../../src/harness/harnessProcesses.ts";
import { turnRequestOf } from "../fixtures/turns.ts";

type FakeConnection = HarnessConnection & {
  hasBackground: boolean;
  hasPendingWake: boolean;
  isClosed: boolean;
  isExited: boolean;
};

/** A fake protocol exposing connection exit, background wake, and signal hooks for pool lifecycle tests. */
const fakeProtocolOf = (
  behavior: (
    connection: FakeConnection,
    signals: ProcessSignals,
    turn: PooledTurn,
    request: TurnRequest,
  ) => Effect.Effect<TurnEnd>,
) => {
  const connections: Array<FakeConnection> = [];
  const signalsByConnection = new Map<FakeConnection, ProcessSignals>();
  const protocol: HarnessProtocol<FakeConnection> = {
    interrupt: () => Effect.succeed(true),
    restartKeyOf: (request) => request.model,
    runTurn: (connection, request, turn) => {
      const signals = signalsByConnection.get(connection);
      if (signals === undefined) throw new Error("Missing signals for connection.");
      return behavior(connection, signals, turn, request);
    },
    start: (_request, signals) =>
      Effect.sync(() => {
        const connection: FakeConnection = {
          close: () => {
            connection.isClosed = true;
            connection.isExited = true;
          },
          hasBackground: false,
          hasBackgroundWake: () => connection.hasPendingWake,
          hasBackgroundWork: () => connection.hasBackground,
          hasExited: () => connection.isExited,
          hasPendingWake: false,
          isClosed: false,
          isExited: false,
          sessionId: `session-${connections.length + 1}`,
        };
        connections.push(connection);
        signalsByConnection.set(connection, signals);
        return connection;
      }),
    steer: () => Effect.succeed(true),
  };
  return { connections, protocol };
};

describe("closing exited and retired harness processes", () => {
  it.live("closes a process at once when it has already exited by the end of a successful turn", () =>
    Effect.gen(function* () {
      const abandoned: Array<{ isAbandoned: boolean; tasks: ReadonlyArray<BackgroundTask>; threadId: string }> = [];
      const { connections, protocol } = fakeProtocolOf((connection, signals) =>
        Effect.sync(() => {
          connection.hasBackground = true;
          connection.isExited = true;
          // Exit arrives while the turn is still running, so the idle exited callback ignores it.
          signals.exited();
          return { isInterrupted: false, usage: null };
        }),
      );
      const pool = yield* makeHarnessProcesses(protocol, { backgroundHold: "1 hour", idleTimeout: "10 minutes" });
      pool.onBackgroundWork((threadId, tasks, isAbandoned) =>
        Effect.sync(() => {
          abandoned.push({ isAbandoned: isAbandoned === true, tasks, threadId });
        }),
      );
      const outcome = yield* pool.runTurn(turnRequestOf());
      expect(outcome.isInterrupted).toBe(false);
      expect(connections[0]?.isClosed).toBe(true);
      yield* Effect.sleep("20 millis");
      expect(abandoned).toEqual([{ isAbandoned: true, tasks: [], threadId: "thread-1" }]);
    }).pipe(Effect.scoped),
  );

  it.live("closes a retired process even while settlement is pending and never wakes or reuses it", () =>
    Effect.gen(function* () {
      const settlement = yield* Deferred.make<void>();
      let wakes = 0;
      const { connections, protocol } = fakeProtocolOf((connection) =>
        Effect.sync(() => {
          connection.hasBackground = true;
          connection.hasPendingWake = true;
          return { isInterrupted: false, usage: null };
        }),
      );
      const pool = yield* makeHarnessProcesses(protocol, { backgroundHold: "1 hour", idleTimeout: "10 minutes" });
      pool.onBackgroundWake(() =>
        Effect.sync(() => {
          wakes += 1;
          return true;
        }),
      );
      yield* pool.runTurn(turnRequestOf({ awaitSettlement: Deferred.await(settlement) }));
      expect(connections[0]?.isClosed).toBe(false);

      // StopThread retires the process after the harness turn ended, before application settlement finishes.
      pool.retireBackgroundWork("thread-1");
      expect(connections[0]?.isClosed).toBe(true);

      // Releasing settlement must not wake the retired process.
      yield* Deferred.succeed(settlement, void 0);
      yield* Effect.sleep("20 millis");
      expect(wakes).toBe(0);

      // A later turn must start a fresh process rather than reusing the retired one.
      yield* pool.runTurn(turnRequestOf());
      expect(connections).toHaveLength(2);
    }).pipe(Effect.scoped),
  );
});
