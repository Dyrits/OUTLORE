import { describe, expect, it } from "@effect/vitest";
import { Deferred, Effect } from "effect";
import {
  type HarnessConnection,
  type HarnessProtocol,
  makeHarnessProcesses,
  type TurnEnd,
} from "../../src/harness/harnessProcesses.ts";
import { turnRequestOf } from "../fixtures/turns.ts";

// A process must not outlive its use between the harness's turn and the service recording it.

type FakeConnection = HarnessConnection & { hasDied: boolean; isClosed: boolean };

/** A fake protocol whose turns succeed; `whileRunning` acts on the process before the turn returns. */
const fakeProtocolOf = (whileRunning: (connection: FakeConnection) => void = () => {}) => {
  const connections: Array<FakeConnection> = [];
  const end: TurnEnd = { isInterrupted: false, usage: null };
  const protocol: HarnessProtocol<FakeConnection> = {
    interrupt: () => Effect.succeed(true),
    restartKeyOf: (request) => request.model,
    runTurn: (connection) =>
      Effect.sync(() => {
        whileRunning(connection);
        return end;
      }),
    start: () =>
      Effect.sync(() => {
        const connection: FakeConnection = {
          close: () => {
            connection.isClosed = true;
          },
          hasDied: false,
          hasExited: () => connection.hasDied,
          isClosed: false,
          sessionId: "session",
        };
        connections.push(connection);
        return connection;
      }),
    steer: () => Effect.succeed(true),
  };
  return { connections, protocol };
};

describe("ending a thread's harness process around a turn's end", () => {
  it.live("closes a retired process whose turn has ended but is not yet recorded", () =>
    Effect.gen(function* () {
      const { connections, protocol } = fakeProtocolOf();
      const pool = yield* makeHarnessProcesses(protocol, { idleTimeout: "10 minutes" });
      const recorded = yield* Deferred.make<void>();
      const request = turnRequestOf({ awaitSettlement: Deferred.await(recorded) });
      yield* pool.runTurn(request);
      pool.retireBackgroundWork(request.threadId);
      expect(connections[0]?.isClosed).toBe(true);
    }).pipe(Effect.scoped),
  );

  it.live("closes a process that exited during a turn that succeeded, without waiting out its hold", () =>
    Effect.gen(function* () {
      const { connections, protocol } = fakeProtocolOf((connection) => {
        connection.hasDied = true;
      });
      const pool = yield* makeHarnessProcesses(protocol, { idleTimeout: "10 minutes" });
      yield* pool.runTurn(turnRequestOf());
      expect(connections[0]?.isClosed).toBe(true);
    }).pipe(Effect.scoped),
  );
});
