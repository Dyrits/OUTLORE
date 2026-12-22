import { type HarnessName, MessageId, MissionId, type QuestAnswer, RealmId } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { notFound, touchMission } from "../core/index.ts";
import { isNotArchivedErrandOf, isNotBeingDeletedOf, isQuestKindOf } from "../quests/index.ts";
import { changed } from "./followUps.ts";
import { ensureGuildmaster } from "./guildmasterPlace.ts";
import { appendMessage } from "./messageStorage.ts";
import { isPendingDeliveryOf } from "./pendingMessages.ts";
import { RecordedWakes } from "./recordedWakes.ts";
import { isAtWorkOf } from "./threadStatus.ts";

// Owns posting settled quest replies to their Outpost or Borderlands channel (ADR 0033).

export {
  markQuestAnswersRead,
  questAnswersHeading,
  readUnreadQuestAnswers,
  releaseQuestAnswers,
} from "./questAnswerContext.ts";

const excerptLimit = 90;

/** First non-empty line of a message, clipped to 90 characters for the follow-up answer header. */
export const answerExcerptOf = (text: string): string => {
  const firstLine =
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  return firstLine.length > excerptLimit ? `${firstLine.slice(0, excerptLimit - 1)}…` : firstLine;
};

/** Turns posting settled answers to the Outpost channel on or off for one owner quest. */
export const setQuestAnswers = Effect.fnUntraced(function* (missionId: string, isOn: boolean) {
  const sql = yield* SqlClient.SqlClient;
  const [mission] = yield* sql<{ id: string }>`
    SELECT m.id FROM missions m JOIN threads t ON t.id = m.top_thread_id
    WHERE m.id = ${missionId} AND ${isQuestKindOf(sql, "owner", "m")} AND ${isNotBeingDeletedOf(sql, "t")}`;
  if (mission === undefined) return yield* notFound("No such quest.");
  yield* sql`UPDATE missions SET is_answering_channel = ${isOn ? 1 : 0} WHERE id = ${missionId}`;
  yield* touchMission(missionId, yield* Clock.currentTimeMillis);
  return changed(null);
});

/**
 * Posts one answer to the quest's Outpost or Borderlands channel when the quest is settled after open owner requests
 * and has an agent reply newer than the latest delivered request, and wakes that channel. Callers run it in the
 * turn-completion transaction.
 */
export const answerRequests = Effect.fnUntraced(function* (missionId: string, hasBackgroundWork = false) {
  const sql = yield* SqlClient.SqlClient;
  const [mission] = yield* sql<{
    anchorMessageId: string | null;
    isAnsweringChannel: number;
    isOutpostArchived: number;
    isRitual: number;
    realmId: string;
    title: string;
    topThreadId: string;
    workspaceId: string | null;
  }>`SELECT m.title, m.top_thread_id AS topThreadId, m.is_answering_channel AS isAnsweringChannel,
      m.realm_id AS realmId, top.workspace_id AS workspaceId, top.anchor_message_id AS anchorMessageId,
      EXISTS (SELECT 1 FROM rituals r WHERE r.mission_id = m.id) AS isRitual,
      COALESCE(w.archived_at IS NOT NULL, 0) AS isOutpostArchived
    FROM missions m
    JOIN threads top ON top.id = m.top_thread_id
    LEFT JOIN workspaces w ON w.id = top.workspace_id
    WHERE m.id = ${missionId} AND ${isQuestKindOf(sql, "owner", "m")} AND ${isNotBeingDeletedOf(sql, "top")}`;
  if (mission === undefined) return;

  const openRequests = yield* sql<{
    deliveredTurnId: string | null;
    messageId: string;
    sequence: number;
  }>`SELECT r.message_id AS messageId, m.delivered_turn_id AS deliveredTurnId, m.sequence
    FROM quest_requests r
    JOIN messages m ON m.id = r.message_id
    WHERE r.mission_id = ${missionId} AND r.answered_message_id IS NULL
    ORDER BY m.sequence ASC`;
  if (openRequests.length === 0) return;

  const openIds = openRequests.map((request) => request.messageId);
  if (mission.isAnsweringChannel === 0 || mission.isRitual === 1 || mission.isOutpostArchived === 1) {
    yield* sql`UPDATE quest_requests SET answered_message_id = '' WHERE message_id IN ${sql.in(openIds)}`;
    return;
  }

  if (hasBackgroundWork) return;

  // Settled: no running turn, no undelivered message, and no non-aside thread Underway, Waiting, or in Attention.
  const [unsettled] = yield* sql<{ isUnsettled: number }>`
    SELECT (
      EXISTS (
        SELECT 1 FROM turns u JOIN threads t ON t.id = u.thread_id
        WHERE t.mission_id = ${missionId} AND t.is_aside = 0 AND ${isNotArchivedErrandOf(sql, "t")}
          AND u.status = 'running'
      )
      OR EXISTS (
        SELECT 1 FROM messages m JOIN threads t ON t.id = m.thread_id
        WHERE t.mission_id = ${missionId} AND t.is_aside = 0 AND ${isNotArchivedErrandOf(sql, "t")}
          AND ${isPendingDeliveryOf(sql)}
      )
      OR EXISTS (
        SELECT 1 FROM threads t
        WHERE t.mission_id = ${missionId} AND t.is_aside = 0 AND ${isNotArchivedErrandOf(sql, "t")}
          AND ${isAtWorkOf(sql)}
      )
    ) AS isUnsettled`;
  if (unsettled?.isUnsettled === 1) return;

  // Never after an interrupt, a stop or a failure: the quest's own latest turn must have completed. The caller may be
  // an errand's turn or background work ending, which say nothing about how the quest's turn ended.
  const [lastTurn] = yield* sql<{ status: string }>`
    SELECT status FROM turns WHERE thread_id = ${mission.topThreadId} ORDER BY started_at DESC, rowid DESC LIMIT 1`;
  if (lastTurn?.status !== "completed") return;

  const deliveredRequests = openRequests.filter((request) => request.deliveredTurnId !== null);
  const latestDelivered = deliveredRequests.at(-1);
  if (latestDelivered === undefined) return;

  const [reply] = yield* sql<{
    harness: HarnessName | null;
    id: string;
    model: string | null;
    text: string;
  }>`SELECT m.id, m.text, m.harness, m.model
    FROM messages m
    WHERE m.thread_id = ${mission.topThreadId}
      AND m.sender_kind = 'agent'
      AND TRIM(m.text) != ''
      AND m.sequence > ${latestDelivered.sequence}
      AND NOT EXISTS (SELECT 1 FROM companion_exchanges ce WHERE ce.reply_message_id = m.id)
    ORDER BY m.sequence DESC LIMIT 1`;
  if (reply === undefined) return;

  const channel = yield* ensureGuildmaster(mission.workspaceId, RealmId.make(mission.realmId));
  const [anchorInChannel] =
    mission.anchorMessageId === null
      ? []
      : yield* sql<{ id: string }>`
          SELECT id FROM messages WHERE id = ${mission.anchorMessageId} AND thread_id = ${channel.threadId}`;
  const replyToMessageId = anchorInChannel?.id ?? null;

  const [opening] = yield* sql<{ id: string }>`
    SELECT id FROM messages
    WHERE thread_id = ${mission.topThreadId} AND sender_kind = 'user' AND is_conversation_only = 0
    ORDER BY sequence ASC LIMIT 1`;
  const answersMessageId = latestDelivered.messageId !== opening?.id ? latestDelivered.messageId : replyToMessageId;

  const now = yield* Clock.currentTimeMillis;
  const answerMessageId = yield* appendMessage({
    fromThreadId: mission.topThreadId,
    harness: reply.harness,
    isConversationOnly: true,
    isQueued: false,
    isResult: false,
    missionId: channel.missionId,
    model: reply.model,
    now,
    senderKind: "thread",
    text: reply.text,
    threadId: channel.threadId,
  });
  if (replyToMessageId !== null) {
    yield* sql`UPDATE messages SET reply_to_message_id = ${replyToMessageId} WHERE id = ${answerMessageId}`;
  }
  yield* sql`INSERT INTO quest_answers (message_id, mission_id, reply_message_id, answers_message_id, read_turn_id)
    VALUES (${answerMessageId}, ${missionId}, ${reply.id}, ${answersMessageId}, NULL)`;
  yield* sql`UPDATE quest_requests SET answered_message_id = ${answerMessageId} WHERE message_id IN ${sql.in(openIds)}`;
  // The answer wakes the channel's assistant once this commits, so it hears back without the owner writing first.
  (yield* RecordedWakes).add(channel.threadId);
});

/** Reads quest-answer metadata for all messages in one thread, keyed by channel message id. */
export const readThreadQuestAnswers = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{
    answersMessageId: string | null;
    answersText: string | null;
    isFollowUp: number;
    messageId: string;
    missionId: string;
    questTitle: string | null;
    senderTitle: string | null;
  }>`SELECT qa.message_id AS messageId, qa.mission_id AS missionId,
      qm.title AS questTitle, cm.sender_title AS senderTitle,
      qa.answers_message_id AS answersMessageId, am.text AS answersText,
      (am.id IS NOT NULL AND am.thread_id = qm.top_thread_id) AS isFollowUp
    FROM quest_answers qa
    JOIN messages cm ON cm.id = qa.message_id
    LEFT JOIN missions qm ON qm.id = qa.mission_id
    LEFT JOIN messages am ON am.id = qa.answers_message_id
    WHERE cm.thread_id = ${threadId}`;
  const byMessageId = new Map<string, QuestAnswer>();
  for (const row of rows) {
    byMessageId.set(row.messageId, {
      answers:
        row.isFollowUp === 1 && row.answersMessageId !== null && row.answersText !== null
          ? { excerpt: answerExcerptOf(row.answersText), messageId: MessageId.make(row.answersMessageId) }
          : null,
      missionId: MissionId.make(row.missionId),
      title: row.questTitle ?? row.senderTitle ?? "Quest",
    });
  }
  return byMessageId;
});
