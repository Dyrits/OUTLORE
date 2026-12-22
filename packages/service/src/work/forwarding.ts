import { type ForwardedFrom, type ForwardedTo, MissionId } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid } from "../core/index.ts";
import { isNotBeingDeletedOf, isQuestKindOf } from "../quests/index.ts";
import { refuseUnreadableImages, runnerOfThread } from "./admission.ts";
import { copyAttachmentsToMessage } from "./attachments.ts";
import { updateJournal } from "./journal.ts";
import { insertMessage } from "./messaging.ts";
import { readRunningTurnId } from "./turnAdmission.ts";

// Channel-to-quest verbatim forwarding (ADR 0033, Batch 3b): copies the owner's own text and files unchanged.

const maxForwardChoices = 3;

/** Validates and resolves the owner message from the channel's running turn to forward. */
export const resolveForwardSource = Effect.fnUntraced(function* (
  channelThreadId: string,
  messageIndex?: number | undefined,
) {
  const sql = yield* SqlClient.SqlClient;
  const turnId = yield* readRunningTurnId(channelThreadId);
  if (turnId === null) {
    return { _tag: "Refused" as const, reason: "Not forwarded: this channel has no running turn." };
  }
  const ownerMessages = yield* sql<{ id: string; text: string }>`
    SELECT id, text FROM messages
    WHERE thread_id = ${channelThreadId}
      AND delivered_turn_id = ${turnId}
      AND sender_kind = 'user'
      AND sender_thread_id IS NULL
      AND is_conversation_only = 0
      AND NOT EXISTS (SELECT 1 FROM suggested_messages s WHERE s.message_id = messages.id)
    ORDER BY sequence ASC`;
  if (ownerMessages.length === 0) {
    return { _tag: "Refused" as const, reason: "Not forwarded: this turn has no owner message to forward." };
  }
  const picked = messageIndex === undefined ? ownerMessages.at(-1) : ownerMessages[messageIndex - 1];
  if (picked === undefined) {
    return {
      _tag: "Refused" as const,
      reason: `Not forwarded: message ${String(messageIndex)} is out of range (this turn has ${ownerMessages.length}).`,
    };
  }
  const [already] = yield* sql<{ missionId: string }>`
    SELECT mission_id AS missionId FROM message_forwards WHERE source_message_id = ${picked.id}`;
  if (already !== undefined) {
    return { _tag: "Refused" as const, reason: "Not forwarded: this message was already forwarded." };
  }
  return { _tag: "Source" as const, messageId: picked.id, text: picked.text };
});

type ValidTarget = {
  readonly missionId: string;
  readonly outpostName: string;
  readonly title: string;
  readonly topThreadId: string;
};

/** Checks that one quest is a valid forward target for the calling channel thread. */
export const validateForwardTarget = Effect.fnUntraced(function* (
  channelThreadId: string,
  missionId: string,
): Effect.fn.Return<
  { readonly _tag: "Refused"; readonly reason: string } | { readonly _tag: "Valid"; readonly target: ValidTarget },
  never,
  SqlClient.SqlClient
> {
  const sql = yield* SqlClient.SqlClient;
  const [caller] = yield* sql<{
    channel: string | null;
    outpostId: string | null;
    outpostName: string | null;
    realmId: string;
  }>`SELECT m.chronicler_channel AS channel, m.realm_id AS realmId,
      t.workspace_id AS outpostId, w.name AS outpostName
    FROM threads t
    JOIN missions m ON m.id = t.mission_id
    LEFT JOIN workspaces w ON w.id = t.workspace_id
    WHERE t.id = ${channelThreadId}`.pipe(Effect.orDie);
  if (caller === undefined || caller.channel === null) {
    return { _tag: "Refused", reason: "Not forwarded: only a channel conversation can forward messages." };
  }

  const [target] = yield* sql<{
    ending: string | null;
    id: string;
    isDeleting: number;
    isOwnerQuest: number;
    isRitual: number;
    outpostId: string | null;
    realmId: string;
    title: string;
    topThreadId: string;
  }>`SELECT m.id, m.title, m.top_thread_id AS topThreadId, m.ending, m.realm_id AS realmId,
      top.workspace_id AS outpostId, top.is_deleting AS isDeleting,
      ${isQuestKindOf(sql, "owner", "m")} AS isOwnerQuest,
      EXISTS (SELECT 1 FROM rituals r WHERE r.mission_id = m.id) AS isRitual
    FROM missions m
    JOIN threads top ON top.id = m.top_thread_id
    WHERE m.id = ${missionId}`.pipe(Effect.orDie);

  if (target === undefined || target.isDeleting === 1) {
    return { _tag: "Refused", reason: `Not forwarded: quest ${missionId} does not exist.` };
  }
  if (target.isOwnerQuest !== 1) {
    return { _tag: "Refused", reason: `Not forwarded: ${missionId} is not a quest.` };
  }
  if (target.isRitual === 1) {
    return { _tag: "Refused", reason: `Not forwarded: "${target.title}" is a Ritual.` };
  }
  if (target.ending === "Fulfilled") {
    return { _tag: "Refused", reason: `Not forwarded: "${target.title}" is already Fulfilled.` };
  }
  if (target.ending === "Archived") {
    return { _tag: "Refused", reason: `Not forwarded: "${target.title}" is archived.` };
  }
  if (target.realmId !== caller.realmId || target.outpostId !== caller.outpostId) {
    return { _tag: "Refused", reason: `Not forwarded: "${target.title}" belongs to another channel.` };
  }
  return {
    _tag: "Valid",
    target: {
      missionId: target.id,
      outpostName: caller.outpostName ?? "the Borderlands",
      title: target.title,
      topThreadId: target.topThreadId,
    },
  };
});

/** Validates a list of 1 to 3 quest ids for `forward_message`, deduplicating while keeping order. */
export const validateForwardTargets = Effect.fnUntraced(function* (
  channelThreadId: string,
  questIds: ReadonlyArray<string>,
) {
  const unique = [...new Set(questIds.map((id) => id.trim()).filter((id) => id !== ""))];
  if (unique.length === 0) {
    return { _tag: "Refused" as const, reason: "Not forwarded: name at least one quest." };
  }
  if (unique.length > maxForwardChoices) {
    return { _tag: "Refused" as const, reason: `Not forwarded: name at most ${maxForwardChoices} quests.` };
  }
  const targets: Array<ValidTarget> = [];
  for (const id of unique) {
    const checked = yield* validateForwardTarget(channelThreadId, id);
    if (checked._tag === "Refused") return checked;
    targets.push(checked.target);
  }
  return { _tag: "Valid" as const, targets };
});

/**
 * Copies the owner's channel message (text and attached files verbatim) into the target quest's top thread,
 * queues it behind any running turn, records `message_forwards`, and logs a quest journal entry.
 */
export const forwardMessageToQuest = Effect.fnUntraced(function* (
  channelThreadId: string,
  sourceMessageId: string,
  missionId: string,
) {
  const sql = yield* SqlClient.SqlClient;
  const [already] = yield* sql<{ missionId: string }>`
    SELECT mission_id AS missionId FROM message_forwards WHERE source_message_id = ${sourceMessageId}`;
  if (already !== undefined) return yield* invalid("This message was already forwarded.");

  const checked = yield* validateForwardTarget(channelThreadId, missionId);
  if (checked._tag === "Refused") return yield* invalid(checked.reason);
  const { target } = checked;

  const [source] = yield* sql<{ text: string }>`
    SELECT text FROM messages
    WHERE id = ${sourceMessageId} AND thread_id = ${channelThreadId} AND sender_kind = 'user'`;
  if (source === undefined) return yield* invalid("The source message is no longer available to forward.");

  // The same admission a message sent to the quest passes: a runner that cannot read images refuses them, before anything is recorded.
  const attachmentRows = yield* sql<{ id: string }>`SELECT id FROM attachments WHERE message_id = ${sourceMessageId}`;
  yield* refuseUnreadableImages(
    attachmentRows.map((row) => row.id),
    runnerOfThread(target.topThreadId),
  );

  // Inserted as a normal owner message queued behind any running turn; insertMessage also records a quest_request.
  const targetMessageId = yield* insertMessage({
    fromThreadId: null,
    isQueued: true,
    isResult: false,
    text: source.text,
    threadId: target.topThreadId,
  });
  yield* copyAttachmentsToMessage(sourceMessageId, targetMessageId);
  const now = yield* Clock.currentTimeMillis;
  yield* sql`INSERT INTO message_forwards (source_message_id, mission_id, target_message_id, forwarded_at)
    VALUES (${sourceMessageId}, ${target.missionId}, ${targetMessageId}, ${now})`;
  yield* updateJournal(
    target.missionId,
    { kind: "user" },
    `The owner's message was forwarded from ${target.outpostName}.`,
    null,
  );
  return {
    targetMessageId,
    targetMissionId: target.missionId,
    targetThreadId: target.topThreadId,
    targetTitle: target.title,
  };
});

/** Reads forward marks for every message in one thread, keyed by message id. */
export const readThreadForwards = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const outgoing = yield* sql<{
    messageId: string;
    missionId: string;
    title: string | null;
  }>`SELECT mf.source_message_id AS messageId, mf.mission_id AS missionId, qm.title
    FROM message_forwards mf
    JOIN messages sm ON sm.id = mf.source_message_id
    LEFT JOIN missions qm ON qm.id = mf.mission_id
    WHERE sm.thread_id = ${threadId}`;
  const incoming = yield* sql<{
    messageId: string;
    outpostName: string | null;
  }>`SELECT mf.target_message_id AS messageId, w.name AS outpostName
    FROM message_forwards mf
    JOIN messages tm ON tm.id = mf.target_message_id
    JOIN messages sm ON sm.id = mf.source_message_id
    JOIN threads st ON st.id = sm.thread_id
    LEFT JOIN workspaces w ON w.id = st.workspace_id
    WHERE tm.thread_id = ${threadId} AND ${isNotBeingDeletedOf(sql, "st")}`;
  const forwardedToById = new Map<string, ForwardedTo>();
  for (const row of outgoing) {
    forwardedToById.set(row.messageId, {
      missionId: MissionId.make(row.missionId),
      title: row.title ?? "Quest",
    });
  }
  const forwardedFromById = new Map<string, ForwardedFrom>();
  for (const row of incoming) {
    forwardedFromById.set(row.messageId, {
      outpostName: row.outpostName ?? "the Borderlands",
    });
  }
  return { forwardedFromById, forwardedToById };
});
