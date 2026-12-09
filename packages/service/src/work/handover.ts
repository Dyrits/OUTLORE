import type { BackupCompanion, EffortChoice, HarnessName, ModelChoice } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { Harness, newId, notFound, tokensOf } from "../core/index.ts";
import { checkAccount, checkBackups, harnessLabels, type Runner } from "../harness/index.ts";
import { readContextLimit } from "../lore/index.ts";
import { readStoredAttachments } from "./attachments.ts";
import { writeAbandonment } from "./backgroundAbandonment.ts";
import { BackgroundWork } from "./backgroundWork.ts";
import { changed, unchanged } from "./followUps.ts";
import { isNotBeingDeletedOf } from "./questVisibility.ts";

// Handover (thread-handover): the owner changes a thread's harness, account, model, or effort between turns.
// A harness's own session cannot be resumed by another harness or under another account, so such a change
// starts a new session that is given the thread's whole conversation (ADR 0006); a change of model or
// effort alone carries on in the same session.

/** The share of the new model's context window the replayed conversation may take, in percent (provisional until the owner settles thread-handover, Long conversations). */
const historyWindowPercent = 50;

/**
 * The runner as one comparable text, which a thread keeps in `handover_from` while the owner's change waits for a turn
 * (saved before: the format must not change).
 */
const runnerKeyOf = (runner: Runner) => JSON.stringify([runner.harness, runner.accountId, runner.model, runner.effort]);

/** What a handover line says: the new runner in words, as the thread's conversation shows it. */
const handoverTextOf = (runner: Runner, accountLabel: string | null, fellBackAfter: string | null) =>
  [
    `${fellBackAfter === null ? "Handed over" : "Fell back"} to ${harnessLabels[runner.harness]}`,
    runner.model === "default" ? "default model" : runner.model,
    ...(accountLabel === null ? [] : [accountLabel]),
    `${runner.effort} effort`,
    ...(fellBackAfter === null ? [] : [fellBackAfter.trim().split("\n")[0]?.slice(0, 160) ?? ""]),
  ].join(" · ");

/**
 * Changes the thread's runner. Allowed while the thread is in a turn too: that turn finishes on the runner it started
 * on (`isRunnerChangedSince` keeps it from saving its session or falling back), and the next one runs on the new
 * runner. A change of harness or account forgets the harness session, so the thread's next turn starts a new one with
 * the conversation so far. The owner's change starts no turn and leaves no line until one does
 * (`recordPendingHandover`): a message waiting after a failed turn runs on the new runner when the owner retries or
 * writes again. A fallback (backups, rituals) passes the failure that caused it, which the line then gives after the
 * new runner, and runs the waiting messages at once.
 */
export const changeThreadRunner = Effect.fnUntraced(function* (
  threadId: string,
  runner: Runner,
  {
    backups = null,
    fellBackAfter = null,
  }: { backups?: ReadonlyArray<BackupCompanion> | null; fellBackAfter?: string | null } = {},
) {
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{
    accountId: string | null;
    effort: EffortChoice;
    harness: HarnessName;
    missionId: string;
    model: ModelChoice;
  }>`SELECT mission_id AS missionId, harness, account_id AS accountId, model, effort
      FROM threads WHERE id = ${threadId} AND ${isNotBeingDeletedOf(sql, "threads")}`;
  if (thread === undefined) return yield* notFound("No such thread.");
  yield* checkAccount(runner);
  // A chosen preset's backups replace the thread's in the same step, so a refusal leaves both as they were.
  if (backups !== null) yield* checkBackups(backups);
  // The owner's own choice of runner starts a thread's failure chain over (thread-panel, Backups).
  if (fellBackAfter === null) yield* sql`UPDATE threads SET backup_step = 0 WHERE id = ${threadId}`;
  if (backups !== null) yield* sql`UPDATE threads SET backups = ${JSON.stringify(backups)} WHERE id = ${threadId}`;
  const isNewSession = runner.harness !== thread.harness || runner.accountId !== thread.accountId;
  if (!isNewSession && runner.model === thread.model && runner.effort === thread.effort)
    return backups === null ? unchanged(null) : changed(null);
  const now = yield* Clock.currentTimeMillis;
  // The owner's change leaves no line yet: the runner it leaves is kept (the first one, across several changes), and
  // the line is written when a turn starts on the runner then chosen (`recordPendingHandover`). A fallback runs at
  // once, so its line is written now, and nothing is left pending.
  const from = runnerKeyOf(thread);
  yield* sql`UPDATE threads SET harness = ${runner.harness}, account_id = ${runner.accountId}, model = ${runner.model},
      effort = ${runner.effort}${isNewSession ? sql`, session_id = NULL` : sql``},
      handover_from = ${fellBackAfter === null ? sql`COALESCE(handover_from, ${from})` : sql`NULL`} WHERE id = ${threadId}`;
  if (fellBackAfter !== null) yield* insertHandover(threadId, runner, fellBackAfter, now);
  if (runner.harness !== thread.harness) {
    // The old process is retired first, so what it still reports cannot bring the abandoned work back.
    const harness = yield* Effect.serviceOption(Harness);
    if (harness._tag === "Some") harness.value.retireBackgroundWork?.(threadId);
    const backgroundWork = yield* Effect.serviceOption(BackgroundWork);
    if (backgroundWork._tag === "Some" && backgroundWork.value.clear(threadId))
      yield* writeAbandonment(threadId, now, backgroundWork.value.has);
  }
  // The owner's change waits for the owner: their next message, or Retry after a failed turn, runs on it. A
  // fallback after a failure runs the waiting messages on the new runner at once.
  return fellBackAfter === null ? changed(null) : changed(null, { threadsToWake: [threadId] });
});

/** Whether the thread's runner is no longer the one this turn started on: the owner changed it during the turn. */
export const isRunnerChangedSince = Effect.fnUntraced(function* (threadId: string, turn: Runner) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<Runner>`
    SELECT harness, account_id AS accountId, model, effort FROM threads WHERE id = ${threadId}`;
  return row !== undefined && runnerKeyOf(row) !== runnerKeyOf(turn);
});

/**
 * Whether the thread still runs on the harness and account of this turn. When the owner changed either during the
 * turn, the turn's harness session belongs to the runner it left and is not kept.
 */
export const isSessionOfThread = Effect.fnUntraced(function* (
  threadId: string,
  turn: Pick<Runner, "accountId" | "harness">,
) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<Pick<Runner, "accountId" | "harness">>`
    SELECT harness, account_id AS accountId FROM threads WHERE id = ${threadId}`;
  return row === undefined || (row.harness === turn.harness && row.accountId === turn.accountId);
});

/** Writes one handover line for a runner, at the given time. */
const insertHandover = Effect.fnUntraced(function* (
  threadId: string,
  runner: Runner,
  fellBackAfter: string | null,
  at: number,
) {
  const sql = yield* SqlClient.SqlClient;
  const [account] =
    runner.accountId === null
      ? []
      : yield* sql<{ label: string }>`SELECT label FROM accounts WHERE id = ${runner.accountId}`;
  yield* insertThreadLine(threadId, handoverTextOf(runner, account?.label ?? null, fellBackAfter), at);
});

/**
 * Writes one line in the thread's conversation beside its handover lines, shown the same way: a handover, or a harness
 * session the thread lost (CHG-0208). Callers run it in a transaction.
 */
export const insertThreadLine = Effect.fnUntraced(function* (threadId: string, text: string, at: number) {
  const sql = yield* SqlClient.SqlClient;
  const lineId = yield* newId;
  yield* sql`INSERT INTO handovers (id, thread_id, text, at) VALUES (${lineId}, ${threadId}, ${text}, ${at})`;
});

/**
 * Called as a turn starts on the thread's current runner: when the owner changed the runner since the last turn,
 * writes one handover line for the runner that now runs, none when it is the one the thread last ran on, and
 * forgets the change. The line belongs to a run, not to each change of a picker.
 */
export const recordPendingHandover = Effect.fnUntraced(function* (threadId: string, at: number) {
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{
    accountId: string | null;
    effort: EffortChoice;
    handoverFrom: string | null;
    harness: HarnessName;
    model: ModelChoice;
  }>`SELECT harness, account_id AS accountId, model, effort, handover_from AS handoverFrom FROM threads WHERE id = ${threadId}`;
  if (thread === undefined || thread.handoverFrom === null) return;
  yield* sql`UPDATE threads SET handover_from = NULL WHERE id = ${threadId}`;
  if (runnerKeyOf(thread) === thread.handoverFrom) return;
  yield* insertHandover(threadId, thread, null, at);
});

/** The thread's handover lines, oldest first. */
export const listHandovers = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<{ at: number; id: string; text: string }>`
      SELECT id, text, at FROM handovers WHERE thread_id = ${threadId} ORDER BY at, rowid`;
});

const readEarlierConversation = Effect.fnUntraced(function* (
  threadId: string,
  turnId: string,
  model: ModelChoice,
  isAfterInterrupt: boolean,
) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{
    fromTitle: string | null;
    id: string;
    isQuestAnswer: number;
    isResult: number;
    questAnswerTitle: string | null;
    sender: "user" | "agent" | "thread";
    text: string;
  }>`
      SELECT m.id, m.sender_kind AS sender, COALESCE(s.title, m.sender_title) AS fromTitle, m.is_result AS isResult, m.text,
        (qa.message_id IS NOT NULL) AS isQuestAnswer, qam.title AS questAnswerTitle
      FROM messages m
        LEFT JOIN threads s ON s.id = m.sender_thread_id
        LEFT JOIN quest_answers qa ON qa.message_id = m.id
        LEFT JOIN missions qam ON qam.id = qa.mission_id
      WHERE m.thread_id = ${threadId}
        AND (
          (${!isAfterInterrupt} AND
            (m.sender_kind = 'agent'
              OR (m.delivered_turn_id IS NOT NULL AND m.delivered_turn_id != ${turnId})
              OR (qa.message_id IS NOT NULL AND qa.read_turn_id IS NOT NULL AND qa.read_turn_id != ${turnId}))
            AND NOT EXISTS (SELECT 1 FROM companion_exchanges e WHERE e.reply_message_id = m.id))
          OR (${isAfterInterrupt} AND (
            m.delivered_turn_id IN (
              SELECT id FROM turns
              WHERE thread_id = ${threadId} AND status = 'interrupted' AND rowid > COALESCE((
                SELECT MAX(rowid) FROM turns WHERE thread_id = ${threadId} AND status = 'completed'
              ), 0)
            )
            -- A quest answer is read, not delivered: it belongs to the interrupted turn that consumed it.
            OR (qa.message_id IS NOT NULL AND qa.read_turn_id IN (
              SELECT id FROM turns
              WHERE thread_id = ${threadId} AND status = 'interrupted' AND rowid > COALESCE((
                SELECT MAX(rowid) FROM turns WHERE thread_id = ${threadId} AND status = 'completed'
              ), 0)
            ))
          ))
        )
      ORDER BY m.sequence`;
  if (rows.length === 0) return null;
  const attachments = yield* readStoredAttachments(rows.map((row) => row.id));
  const lines = rows.map((row) => {
    const speaker =
      row.isQuestAnswer === 1
        ? `Quest "${row.questAnswerTitle ?? row.fromTitle ?? "Quest"}"`
        : row.sender === "agent"
          ? "You"
          : row.sender === "user"
            ? "The owner"
            : `${row.isResult ? "Result from thread" : "Thread"} "${row.fromTitle ?? "a thread"}"`;
    const images = (attachments.get(row.id) ?? []).map((file) => `image: ${file.name}`);
    return [`${speaker}: ${row.text}`, ...images].join("\n");
  });
  const allowance = Math.floor(((yield* readContextLimit(model, threadId)).tokens * historyWindowPercent) / 100);
  let usedTokens = 0;
  let firstKeptIndex = lines.length;
  while (firstKeptIndex > 0 && usedTokens + tokensOf(lines[firstKeptIndex - 1] ?? "") <= allowance) {
    firstKeptIndex--;
    usedTokens += tokensOf(lines[firstKeptIndex] ?? "");
  }
  const kept = lines.slice(firstKeptIndex);
  return {
    attachments: isAfterInterrupt ? rows.slice(firstKeptIndex).flatMap((row) => attachments.get(row.id) ?? []) : [],
    text: [
      isAfterInterrupt ? "## Messages from interrupted turns" : "## Conversation so far",
      isAfterInterrupt
        ? "These messages were sent before the interruption. Use them as context for the latest message below. Work from those turns may be incomplete."
        : 'This thread ran before in a harness session you do not have (on another harness, account, or model, or one that could not be resumed), and you now continue it. What follows is its conversation, oldest first, with you as "You". Carry on from it; do not repeat it.',
      ...(firstKeptIndex > 0
        ? [
            `(${firstKeptIndex} earlier ${firstKeptIndex === 1 ? "message was" : "messages were"} left out because the conversation is long.)`,
          ]
        : []),
      kept.join("\n\n"),
    ].join("\n\n"),
  };
});

/** The earlier conversation for a new session, bounded by half its context window, with image names in place of files. */
export const readConversationSoFar = (threadId: string, turnId: string, model: ModelChoice) =>
  readEarlierConversation(threadId, turnId, model, false).pipe(Effect.map((history) => history?.text ?? null));

/** Earlier messages and images that an interrupted Codex turn may have left out of its session history. */
export const readInterruptedConversation = (threadId: string, turnId: string, model: ModelChoice) =>
  readEarlierConversation(threadId, turnId, model, true);

/** The owner's choice of a thread's runner, with the backups of a preset when one is chosen. */
export const chooseThreadRunner = (change: {
  accountId: string | null;
  backups?: ReadonlyArray<BackupCompanion> | undefined;
  effort: EffortChoice;
  harness: HarnessName;
  model: ModelChoice;
  threadId: string;
}) =>
  changeThreadRunner(
    change.threadId,
    { accountId: change.accountId, effort: change.effort, harness: change.harness, model: change.model },
    { backups: change.backups ?? null },
  );
