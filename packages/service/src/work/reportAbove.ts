import { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { BackgroundWork, PendingBackgroundAbandonment } from "../command/index.ts";
import { isErrandArchivedOf, isNotArchivedErrandOf, isNotBeingDeletedOf, isQuestStandingOf } from "../quests/index.ts";
import { ensureGuildmaster } from "./guildmasterPlace.ts";
import { failedQuestTextOf } from "./guildmasterText.ts";
import { insertMessage } from "./messaging.ts";
import { isQuestOutpostArchived, isQuestRealmArchived } from "./outpostAccess.ts";
import { answerRequests } from "./questAnswers.ts";
import { readThreadKind, type ThreadKind } from "./threadKind.ts";

// What the thread above learns of the work beneath it, without the owner asking: an errand's parent, or a quest's
// Outpost or Borderlands channel. An errand's result goes up with the tool that reports it (tree.ts); here are the
// rest: whether the parent can take an errand's news, a turn that failed for good, and a quest that has settled.

/** What decides whether an errand's parent can take its news; null when it has no parent left to tell. */
export const readErrandAbove = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [above] = yield* sql<{
    isArchived: number;
    isParentArchived: number;
    isQuestOpen: number;
    isQuestOver: number;
    parentId: string;
    parentState: string;
    reportedTurnId: string | null;
    title: string;
  }>`SELECT t.title, t.reported_turn_id AS reportedTurnId, p.id AS parentId, p.state AS parentState,
      ${isErrandArchivedOf(sql, "t")} AS isArchived,
      ${isErrandArchivedOf(sql, "p")} AS isParentArchived,
      ${isQuestStandingOf(sql, ["open"], "m")} AS isQuestOpen,
      ${isQuestStandingOf(sql, ["done", "archived"], "m")} AS isQuestOver
    FROM threads t
    JOIN threads p ON p.id = t.parent_id
    JOIN missions m ON m.id = t.mission_id
    WHERE t.id = ${threadId} AND ${isNotBeingDeletedOf(sql, "p")}`;
  return above ?? null;
});

/**
 * The errand's parent hears of its failed turn, unless the parent failed itself, the quest or the errand is over, or
 * that turn had already sent the parent its result.
 */
const reportErrandFailure = Effect.fnUntraced(function* (threadId: string, turnId: string) {
  const above = yield* readErrandAbove(threadId);
  if (above === null || above.reportedTurnId === turnId || above.parentState === "Failed") return;
  if (above.isArchived === 1 || above.isParentArchived === 1 || above.isQuestOpen !== 1) return;
  yield* insertMessage({
    fromThreadId: threadId,
    isQueued: false,
    isResult: false,
    text: `Errand "${above.title}" (id ${threadId}) failed and sends no result.`,
    threadId: above.parentId,
  });
});

/** The channel hears it while the quest owes it an answer: the same quests whose answers it would have posted. */
const reportQuestFailure = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [quest] = yield* sql<{ id: string; realmId: string; title: string; workspaceId: string | null }>`
    SELECT m.id, m.title, m.realm_id AS realmId, top.workspace_id AS workspaceId
    FROM missions m
    JOIN threads top ON top.id = m.top_thread_id
    WHERE top.id = ${threadId} AND m.is_answering_channel = 1 AND ${isNotBeingDeletedOf(sql, "top")}
      AND EXISTS (SELECT 1 FROM quest_requests r WHERE r.mission_id = m.id AND r.answered_message_id IS NULL)`;
  if (quest === undefined) return;
  const channel = yield* ensureGuildmaster(quest.workspaceId, RealmId.make(quest.realmId));
  yield* insertMessage({
    fromThreadId: threadId,
    isQueued: false,
    isResult: false,
    text: failedQuestTextOf(quest.title, quest.id, ""),
    threadId: channel.threadId,
  });
});

/**
 * Tells the thread above of a turn that failed for good, as a message that wakes it. A stop or an interrupt is
 * someone's own choice and is not reported. The failure's own text stays out of the message: a harness wrote it, and a
 * turn's input is not the place for text a harness or what it read could shape. The failed thread still shows it.
 * Callers run it in the failure's transaction.
 */
export const reportFailure = Effect.fnUntraced(function* (threadId: string, missionId: string, turnId: string) {
  if ((yield* isQuestRealmArchived(missionId)) || (yield* isQuestOutpostArchived(missionId))) return;
  const kind = yield* readThreadKind(threadId);
  if (kind === "errand") yield* reportErrandFailure(threadId, turnId);
  if (kind === "quest") yield* reportQuestFailure(threadId);
});

/** Answers the quest once no thread left in it holds background work: `hasBackgroundWork` is null when none can. */
const answerUnlessBackground = Effect.fnUntraced(function* (
  missionId: string,
  hasBackgroundWork: ((id: string) => boolean) | null,
  isHeld = false,
) {
  const sql = yield* SqlClient.SqlClient;
  let hasMissionBackground = isHeld;
  if (!hasMissionBackground && hasBackgroundWork !== null) {
    const threads = yield* sql<{ id: string }>`SELECT id FROM threads
      WHERE mission_id = ${missionId} AND is_aside = 0 AND ${isNotArchivedErrandOf(sql, "threads")}`;
    hasMissionBackground = threads.some((thread) => hasBackgroundWork(thread.id));
  }
  yield* answerRequests(missionId, hasMissionBackground);
});

/**
 * A quest's or an errand's turn or background work ended well: when that settles the quest, the channel gets the answer
 * it is owed, whether or not the errand reported. `hadBackgroundWork` is what the thread still had when its turn ended:
 * it holds the answer even if its process has died since, as abandoned work settles nothing.
 */
export const answerAfterWork = Effect.fnUntraced(function* (
  threadId: string,
  missionId: string,
  kind: ThreadKind | null,
  hasBackgroundWork: ((id: string) => boolean) | null,
  hadBackgroundWork = false,
) {
  if (kind !== "quest" && kind !== "errand") return;
  const isHeld = hadBackgroundWork || hasBackgroundWork?.(threadId) === true;
  yield* answerUnlessBackground(missionId, hasBackgroundWork, isHeld);
});

/**
 * The owner ended an errand's work by stopping, finishing, archiving or deleting it, so no turn of it ends to settle
 * the quest: what the channel is owed is checked again. Work the same command abandons no longer holds the answer.
 */
export const answerAfterErrandEnded = Effect.fnUntraced(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  // An archived quest, alone or with its Outpost or Realm, keeps its requests open for when it is brought back.
  const open = yield* sql`SELECT m.id FROM missions m
    WHERE m.id = ${missionId} AND ${isQuestStandingOf(sql, ["open"], "m")}`;
  if (open.length === 0) return;
  const registry = yield* Effect.serviceOption(BackgroundWork);
  const pending = yield* Effect.serviceOption(PendingBackgroundAbandonment);
  const isAbandoned = (id: string) => pending._tag === "Some" && pending.value.has(id);
  yield* answerUnlessBackground(
    missionId,
    registry._tag === "Some" ? (id) => !isAbandoned(id) && registry.value.has(id) : null,
  );
});

/** The same after a stop, which also reaches a quest's own thread: stopping that one posts nothing. */
export const answerAfterStoppedErrand = Effect.fnUntraced(function* (threadId: string) {
  if ((yield* readThreadKind(threadId)) !== "errand") return;
  const sql = yield* SqlClient.SqlClient;
  const [thread] = yield* sql<{
    missionId: string;
  }>`SELECT mission_id AS missionId FROM threads WHERE id = ${threadId}`;
  if (thread !== undefined) yield* answerAfterErrandEnded(thread.missionId);
});
