import type { BackupCompanion, OpenThreadResult, ThreadId, ThreadPermissionMode } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { newId, notFound } from "../core/index.ts";
import { checkAccount, checkBackups, type Runner, type RunnerChoice, runnerOf } from "../harness/index.ts";
import { insertErrandReply, insertMessage } from "./messaging.ts";
import { openerMessagesOf, openerTailOf } from "./openerContext.ts";
import { ownCopyForChild } from "./ownCopies.ts";
import { isNotBeingDeletedOf } from "./questVisibility.ts";
import { newErrandTitle, titleOf } from "./titles.ts";

// Recording a thread beneath another (thread-tree): what it takes from its parent, where it hangs in the parent's
// conversation, and its first message. Whether it may be opened is its opener's to check (tree.ts). A quest's top
// thread is recorded in missions.ts.

export type Opening = {
  /** The files attached to the first message, added beforehand as drafts (message-attachments). */
  readonly attachmentIds?: ReadonlyArray<string>;
  /** A chosen preset replaces the parent's backups, including with an empty list; null inherits them. */
  readonly backups: ReadonlyArray<BackupCompanion> | null;
  /** The opener's choices; what it leaves out comes from the parent (runnerOf). */
  readonly choice: RunnerChoice;
  /** The message this thread hangs from: the one the owner replied to. Null for an agent's errand, which gets an agent reply of its own. */
  readonly anchorMessageId?: string | null;
  /** An off-topic request the owner kept beneath the thread (thread-tree, Off-topic requests). */
  readonly replyToMessageId?: string | null;
  readonly isAside: boolean;
  readonly isOpenedByAgent: boolean;
  /** Whether the thread gets an own copy of its own (workspace-attachment); otherwise it shares its parent's, if any. */
  readonly isOwnCopyAsked: boolean;
  readonly parentId: string;
  readonly text: string;
  /** A short title the opener gave; null leaves the errand called "Errand" until it names itself. */
  readonly title: string | null;
};

/** The parent's runner and where it works, or undefined when it is gone. */
const readParent = Effect.fnUntraced(function* (parentId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [parent] = yield* sql<
    Runner & {
      backups: string;
      missionId: string;
      permissionMode: ThreadPermissionMode | null;
      workspaceId: string | null;
    }
  >`SELECT mission_id AS missionId, harness, account_id AS accountId, model, effort, workspace_id AS workspaceId, backups, permission_mode AS permissionMode
      FROM threads WHERE id = ${parentId} AND ${isNotBeingDeletedOf(sql, "threads")}`;
  return parent;
});

/**
 * Resolves the anchor message for an agent-opened errand: a single errand anchors directly to the triggering message
 * with no extra bubble, while multiple errands on the same message each get their own agent brief reply so none is
 * asymmetrically tied to an umbrella message.
 */
const resolveAgentAnchor = Effect.fnUntraced(function* (
  parentId: string,
  brief: string,
  replyToMessageId: string | null,
) {
  const sql = yield* SqlClient.SqlClient;
  const [target] =
    replyToMessageId === null
      ? yield* sql<{ id: string; replyToMessageId: string | null }>`
          SELECT id, reply_to_message_id AS replyToMessageId FROM messages
          WHERE thread_id = ${parentId} ORDER BY sequence DESC LIMIT 1`
      : yield* sql<{ id: string; replyToMessageId: string | null }>`
          SELECT id, reply_to_message_id AS replyToMessageId FROM messages
          WHERE thread_id = ${parentId} AND id = ${replyToMessageId}`;
  if (target === undefined) return yield* insertErrandReply(parentId, brief, replyToMessageId);
  // If the latest message is already an agent brief from a multi-errand split, keep sibling briefs tied to its trigger.
  if (replyToMessageId === null && target.replyToMessageId !== null) {
    const [splitErrand] = yield* sql<{ id: string }>`
      SELECT id FROM threads WHERE anchor_message_id = ${target.id} AND is_opened_by_agent = 1 AND ${isNotBeingDeletedOf(sql, "threads")} LIMIT 1`;
    if (splitErrand !== undefined) return yield* insertErrandReply(parentId, brief, target.replyToMessageId);
  }
  const [existing] = yield* sql<{ id: string; isOpenedByAgent: number }>`
    SELECT id, is_opened_by_agent AS isOpenedByAgent FROM threads
    WHERE anchor_message_id = ${target.id} AND ${isNotBeingDeletedOf(sql, "threads")} LIMIT 1`;
  const [existingSplit] = yield* sql<{ id: string }>`
    SELECT t.id FROM threads t JOIN messages m ON m.id = t.anchor_message_id
    WHERE m.thread_id = ${parentId} AND m.reply_to_message_id = ${target.id}
      AND t.is_opened_by_agent = 1 AND ${isNotBeingDeletedOf(sql)} LIMIT 1`;
  if (existing === undefined && existingSplit === undefined) return target.id;
  if (existing !== undefined && existing.isOpenedByAgent === 1) {
    const [firstMessage] = yield* sql<{ text: string }>`
      SELECT text FROM messages WHERE thread_id = ${existing.id} ORDER BY sequence ASC LIMIT 1`;
    const existingReplyId = yield* insertErrandReply(parentId, firstMessage?.text ?? "", target.id);
    yield* sql`UPDATE threads SET anchor_message_id = ${existingReplyId} WHERE id = ${existing.id}`;
  }
  return yield* insertErrandReply(parentId, brief, target.id);
});

/**
 * Records a thread beneath the parent, in the parent's workspace and, unless chosen, with its harness,
 * account, model, effort, and backup Companions, and its first message: the opener's request. The command that opens it wakes
 * it. The errand starts with the parent’s permission setting.
 */
export const recordThread = Effect.fnUntraced(function* (opening: Opening) {
  const sql = yield* SqlClient.SqlClient;
  const parent = yield* readParent(opening.parentId);
  if (parent === undefined) return yield* notFound("No such thread.");
  const runner = yield* checkAccount(runnerOf(parent, opening.choice));
  if (opening.backups !== null) yield* checkBackups(opening.backups);
  const backups = opening.backups === null ? parent.backups : JSON.stringify(opening.backups);
  const threadId = yield* newId;
  // An aside starts from the off-topic request alone, without its opener's conversation.
  const openerMessages = opening.isAside ? null : yield* openerMessagesOf(opening.parentId);
  // Only a thread the owner opens with a message of its own leans on the conversation around it: an agent's request is
  // meant to be complete, and a Reply's anchored message is its context.
  const openerTail =
    opening.isAside || opening.isOpenedByAgent || opening.anchorMessageId != null
      ? null
      : yield* openerTailOf(opening.parentId);
  const ownCopy = yield* ownCopyForChild(opening.parentId, threadId, opening.isOwnCopyAsked);
  yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, harness, account_id, model, effort, workspace_id, title, is_opened_by_agent, opener_messages, opener_tail, is_aside, backups, own_copy, own_copy_branch, permission_mode)
      VALUES (${threadId}, ${parent.missionId}, ${opening.parentId}, 'Resting', ${runner.harness}, ${runner.accountId},
        ${runner.model}, ${runner.effort}, ${parent.workspaceId}, ${titleOf(opening.title ?? "") || newErrandTitle}, ${opening.isOpenedByAgent ? 1 : 0},
        ${openerMessages}, ${openerTail}, ${opening.isAside ? 1 : 0}, ${backups}, ${ownCopy?.path ?? null}, ${ownCopy?.branch ?? null}, ${parent.permissionMode})`;
  // The errand's anchor: the message the owner replied to, or the triggering message (split on multiple errands).
  const anchorId =
    opening.anchorMessageId ??
    (opening.isOpenedByAgent && !opening.isAside
      ? yield* resolveAgentAnchor(opening.parentId, opening.text, opening.replyToMessageId ?? null)
      : null);
  if (anchorId !== null) yield* sql`UPDATE threads SET anchor_message_id = ${anchorId} WHERE id = ${threadId}`;
  return threadId as ThreadId;
});

/** Records the thread and then its first message, which the command that opens it wakes it with. */
export const insertThread = Effect.fnUntraced(function* (opening: Opening) {
  const threadId = yield* recordThread(opening);
  const messageId = yield* insertMessage({
    fromThreadId: opening.isOpenedByAgent ? opening.parentId : null,
    isQueued: false,
    isResult: false,
    text: opening.text,
    threadId,
    ...(opening.attachmentIds === undefined ? {} : { attachmentIds: opening.attachmentIds }),
  });
  return { messageId, threadId } satisfies OpenThreadResult;
});
