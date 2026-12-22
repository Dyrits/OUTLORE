import type { ThreadActions, ThreadState } from "@outlore/contracts";
import type { SqlClient } from "effect/sql";

// What each thread state allows: the one module that classifies every `ThreadState` and blocker, in both
// TypeScript and SQL, so turn admission, sibling sweeps, recovery, limits, budgets, quest moves, Rituals,
// and the owner's actions all read the same rules (thread-tree, Thread states; CHG-0830).

/** New errands are opened directly beneath the quest. */
export const maxOwnerDepth = 1;

/** What a thread waits on the owner for outside a turn: a missing folder, chatter, or a budget. */
export type HoldReason = "MissingWorkspace" | "Chatter" | "Budget";

/** The status fields a thread's state predicates read. */
export type ThreadStatus = {
  readonly blocker: string | null;
  readonly state: ThreadState;
};

/** Every thread state, in one place, so SQL fragments are derived from the same tables as the predicates. */
const allStates = [
  "Underway",
  "Waiting",
  "Attention",
  "Resting",
  "Fulfilled",
  "Failed",
  "Stopped",
] as const satisfies ReadonlyArray<ThreadState>;

/** States in which a thread may start a new turn. */
const turnTakingByState = {
  Attention: false,
  Failed: true,
  Fulfilled: true,
  Resting: true,
  Stopped: false,
  Underway: false,
  Waiting: true,
} satisfies Record<ThreadState, boolean>;

/** States in which a sibling sweep may wake a thread that has pending messages. */
const sweepableByState = {
  Attention: false,
  Failed: false,
  Fulfilled: false,
  Resting: true,
  Stopped: false,
  Underway: false,
  Waiting: true,
} satisfies Record<ThreadState, boolean>;

/** States in which a thread is at work, keeps its parent Waiting, and can be stopped. */
const atWorkByState = {
  Attention: true,
  Failed: false,
  Fulfilled: false,
  Resting: false,
  Stopped: false,
  Underway: true,
  Waiting: true,
} satisfies Record<ThreadState, boolean>;

/** States in which the owner continues a thread with Resume. */
const resumableByState = {
  Attention: false,
  Failed: false,
  Fulfilled: false,
  Resting: false,
  Stopped: true,
  Underway: false,
  Waiting: false,
} satisfies Record<ThreadState, boolean>;

const sqlInStates = (table: Record<ThreadState, boolean>, thread: string) => {
  const matching = allStates.filter((state) => table[state]);
  return `${thread}.state IN (${matching.map((state) => `'${state}'`).join(", ")})`;
};

/** Whether a thread in `state` may be admitted for a new turn. */
export const mayTakeTurn = (state: ThreadState): boolean => turnTakingByState[state];

/** Whether thread `t` may be admitted for a new turn, as an SQL condition. */
export const mayTakeTurnOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(sqlInStates(turnTakingByState, thread));

/** Whether a sibling sweep may wake a thread in `state` when it has pending messages. */
export const maySweep = (state: ThreadState): boolean => sweepableByState[state];

/** Whether a sibling sweep may wake thread `t` when it has pending messages, as an SQL condition. */
export const maySweepOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(sqlInStates(sweepableByState, thread));

/** Whether a thread in `state` is at work, keeps its parent Waiting, and may be stopped. */
export const isAtWork = (state: ThreadState): boolean => atWorkByState[state];

/** Whether thread `t` is at work, keeps its parent Waiting, and may be stopped, as an SQL condition. */
export const isAtWorkOf = (sql: SqlClient.SqlClient, thread = "t") => sql.literal(sqlInStates(atWorkByState, thread));

/** Whether a thread waits on the owner inside its running turn (an approval question or off-topic suggestion). */
export const isWaitingInTurn = (thread: ThreadStatus): boolean =>
  thread.state === "Attention" && thread.blocker === null;

/** Whether thread `t` waits on the owner inside its running turn, as an SQL condition. */
export const isWaitingInTurnOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(`(${thread}.state = 'Attention' AND ${thread}.blocker IS NULL)`);

/** Whether a thread is held in Attention for `reason` outside any turn. */
export const isHeldFor = (thread: ThreadStatus, reason: HoldReason): boolean =>
  thread.state === "Attention" && thread.blocker === reason;

/** Whether thread `t` is held in Attention for `reason` outside any turn, as an SQL condition. */
export const isHeldForOf = (sql: SqlClient.SqlClient, reason: HoldReason, thread = "t") =>
  sql.literal(`(${thread}.state = 'Attention' AND ${thread}.blocker = '${reason}')`);

/** Whether thread `t` is held in Attention for any reason outside a turn, as an SQL condition. */
export const isHeldOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(`(${thread}.state = 'Attention' AND ${thread}.blocker IS NOT NULL)`);

/** Whether thread `t` waits on the owner at all, in a turn or held outside one, as an SQL condition. */
export const isInAttentionOf = (sql: SqlClient.SqlClient, thread = "t") => sql.literal(`${thread}.state = 'Attention'`);

/** Whether thread `t` ended its last turn in failure, as an SQL condition. */
export const isFailedOf = (sql: SqlClient.SqlClient, thread = "t") => sql.literal(`${thread}.state = 'Failed'`);

/** Whether a thread counts as running in a turn: Underway, or waiting on the owner inside its turn. */
export const isRunning = (thread: ThreadStatus): boolean => thread.state === "Underway" || isWaitingInTurn(thread);

/** Whether thread `t` counts as running in a turn, as an SQL condition. */
export const isRunningOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(`(${thread}.state = 'Underway' OR (${thread}.state = 'Attention' AND ${thread}.blocker IS NULL))`);

/** Whether the owner may continue a thread in `state` with Resume. */
export const canResume = (state: ThreadState): boolean => resumableByState[state];

/** Whether the owner may continue thread `t` with Resume, as an SQL condition. */
export const canResumeOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(sqlInStates(resumableByState, thread));

/** Whether Retry can run on the thread now: either a missing-workspace hold or a failed turn that may take a turn. */
export const canRetry = (thread: ThreadStatus & { readonly failure: string | null }): boolean =>
  isHeldFor(thread, "MissingWorkspace") ||
  (thread.blocker === null && thread.failure !== null && mayTakeTurn(thread.state));

/** Whether Retry can run on thread `t` now, as an SQL condition. */
export const canRetryOf = (sql: SqlClient.SqlClient, thread = "t") =>
  sql.literal(
    `((${thread}.state = 'Attention' AND ${thread}.blocker = 'MissingWorkspace') OR (${thread}.blocker IS NULL AND ${thread}.failure IS NOT NULL AND ${sqlInStates(turnTakingByState, thread)}))`,
  );

/** What the owner can do with a thread in this state, for every interface to offer the same. */
export const threadActionsOf = (
  thread: ThreadStatus & {
    readonly depth: number;
    readonly failure: string | null;
  },
): ThreadActions => ({
  canOpenBeneath: thread.depth < maxOwnerDepth,
  canResume: canResume(thread.state),
  canRetry: canRetry(thread),
  canStop: isAtWork(thread.state),
  isInTurn: isRunning(thread),
});
