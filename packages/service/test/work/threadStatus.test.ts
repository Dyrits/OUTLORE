import { describe, expect, it } from "@effect/vitest";
import type { ThreadState } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import {
  canResume,
  canResumeOf,
  canRetry,
  canRetryOf,
  type HoldReason,
  isAtWork,
  isAtWorkOf,
  isHeldFor,
  isHeldForOf,
  isRunning,
  isRunningOf,
  isWaitingInTurn,
  isWaitingInTurnOf,
  maySweep,
  maySweepOf,
  mayTakeTurn,
  mayTakeTurnOf,
  threadActionsOf,
} from "../../src/work/lifecycle.ts";
import { fixture } from "../fixtures/service.ts";

// What each thread state allows (CHG-0830): every combination of state, blocker and failure asked through
// both the TypeScript predicates and the SQL fragments against SQLite, verifying they always agree.

const fixtures: ReturnType<typeof fixture>[] = [];
const setup = () => {
  const value = fixture();
  fixtures.push(value);
  return value;
};
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

const states: ReadonlyArray<ThreadState> = [
  "Underway",
  "Waiting",
  "Attention",
  "Resting",
  "Fulfilled",
  "Failed",
  "Stopped",
];

const blockers: ReadonlyArray<HoldReason | null> = [null, "MissingWorkspace", "Chatter", "Budget"];

const failures: ReadonlyArray<string | null> = [null, "No capacity"];

type MatrixRow = {
  readonly blocker: HoldReason | null;
  readonly failure: string | null;
  readonly id: string;
  readonly state: ThreadState;
};

const matrix: ReadonlyArray<MatrixRow> = states.flatMap((state) =>
  blockers.flatMap((blocker) =>
    failures.map((failure) => ({
      blocker,
      failure,
      id: `th_${state}_${blocker ?? "none"}_${failure === null ? "ok" : "err"}`,
      state,
    })),
  ),
);

/** Inserts one thread row for every `(state, blocker, failure)` combination into one mission. */
const seedMatrix = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const first = matrix[0];
  if (first === undefined) return;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at)
    VALUES ('m_matrix', ${first.id}, 'Matrix', 1, 1)`;
  for (const row of matrix) {
    yield* sql`INSERT INTO threads (id, mission_id, state, blocker, failure, harness, model, effort, title)
      VALUES (${row.id}, 'm_matrix', ${row.state}, ${row.blocker}, ${row.failure}, 'claude', 'default', 'default', ${row.id})`;
  }
});

/** The matrix thread ids matching an SQL condition. */
const matrixWhere = (condition: (sql: SqlClient.SqlClient) => unknown) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql<{ id: string }>`
      SELECT t.id FROM threads t WHERE t.mission_id = 'm_matrix' AND ${condition(sql)} ORDER BY t.id`;
    return rows.map((row) => row.id);
  });

const idsFor = (predicate: (row: MatrixRow) => boolean) =>
  matrix
    .filter(predicate)
    .map((row) => row.id)
    .sort();

describe("classifying what each thread state allows", () => {
  it("classifies every state for turn admission, sibling sweeps, work and resume", () => {
    expect(states.filter(mayTakeTurn)).toEqual(["Waiting", "Resting", "Fulfilled", "Failed"]);
    expect(states.filter(maySweep)).toEqual(["Waiting", "Resting"]);
    expect(states.filter(isAtWork)).toEqual(["Underway", "Waiting", "Attention"]);
    expect(states.filter(canResume)).toEqual(["Stopped"]);
  });

  it.live("agrees between every TypeScript predicate and SQL fragment across all states, blockers and failures", () =>
    Effect.gen(function* () {
      yield* seedMatrix;
      expect(yield* matrixWhere((sql) => mayTakeTurnOf(sql))).toEqual(idsFor((row) => mayTakeTurn(row.state)));
      expect(yield* matrixWhere((sql) => maySweepOf(sql))).toEqual(idsFor((row) => maySweep(row.state)));
      expect(yield* matrixWhere((sql) => isAtWorkOf(sql))).toEqual(idsFor((row) => isAtWork(row.state)));
      expect(yield* matrixWhere((sql) => isWaitingInTurnOf(sql))).toEqual(idsFor((row) => isWaitingInTurn(row)));
      expect(yield* matrixWhere((sql) => isRunningOf(sql))).toEqual(idsFor((row) => isRunning(row)));
      expect(yield* matrixWhere((sql) => canResumeOf(sql))).toEqual(idsFor((row) => canResume(row.state)));
      expect(yield* matrixWhere((sql) => canRetryOf(sql))).toEqual(idsFor((row) => canRetry(row)));
      for (const reason of ["MissingWorkspace", "Chatter", "Budget"] as const) {
        expect(yield* matrixWhere((sql) => isHeldForOf(sql, reason))).toEqual(idsFor((row) => isHeldFor(row, reason)));
      }
    }).pipe(Effect.provide(setup().layer)),
  );

  it("offers Retry only for a missing-workspace hold or an unblocked failed thread that may take a turn", () => {
    expect(canRetry({ blocker: null, failure: "No capacity", state: "Failed" })).toBe(true);
    expect(canRetry({ blocker: null, failure: "No capacity", state: "Resting" })).toBe(true);
    expect(canRetry({ blocker: "MissingWorkspace", failure: null, state: "Attention" })).toBe(true);
    expect(canRetry({ blocker: "Budget", failure: "No capacity", state: "Attention" })).toBe(false);
    expect(canRetry({ blocker: "Chatter", failure: "No capacity", state: "Attention" })).toBe(false);
    expect(canRetry({ blocker: null, failure: "No capacity", state: "Underway" })).toBe(false);
    expect(canRetry({ blocker: null, failure: "No capacity", state: "Attention" })).toBe(false);
    expect(canRetry({ blocker: null, failure: "No capacity", state: "Stopped" })).toBe(false);
    expect(canRetry({ blocker: null, failure: null, state: "Failed" })).toBe(false);
  });

  it("derives the owner's thread actions from the same predicates", () => {
    expect(threadActionsOf({ blocker: null, depth: 0, failure: "No capacity", state: "Failed" })).toEqual({
      canOpenBeneath: true,
      canResume: false,
      canRetry: true,
      canStop: false,
      isInTurn: false,
    });
    expect(threadActionsOf({ blocker: "Budget", depth: 0, failure: "No capacity", state: "Attention" })).toEqual({
      canOpenBeneath: true,
      canResume: false,
      canRetry: false,
      canStop: true,
      isInTurn: false,
    });
    expect(threadActionsOf({ blocker: null, depth: 1, failure: null, state: "Stopped" })).toEqual({
      canOpenBeneath: false,
      canResume: true,
      canRetry: false,
      canStop: false,
      isInTurn: false,
    });
    expect(threadActionsOf({ blocker: null, depth: 0, failure: null, state: "Attention" })).toEqual({
      canOpenBeneath: true,
      canResume: false,
      canRetry: false,
      canStop: true,
      isInTurn: true,
    });
  });
});
