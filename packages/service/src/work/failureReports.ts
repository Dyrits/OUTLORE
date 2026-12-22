import { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { isErrandArchivedOf, isNotBeingDeletedOf, isQuestStandingOf } from "../quests/index.ts";
import { ensureGuildmaster } from "./guildmasterPlace.ts";
import { clip, failedQuestTextOf } from "./guildmasterText.ts";
import { insertMessage } from "./messaging.ts";
import { isQuestOutpostArchived, isQuestRealmArchived } from "./outpostAccess.ts";
import { readThreadKind } from "./threadKind.ts";

// Tells the thread above of a turn that failed for good, as a message that wakes it: an errand's parent, or a quest's
// Outpost or Borderlands channel. A stop or an interrupt is someone's own choice and is not reported.

const reasonLimit = 400;

/**
 * The errand's parent hears it, unless the parent failed itself, the quest or the errand is over, or the failed turn
 * had already sent the parent its result.
 */
const reportErrandFailure = Effect.fnUntraced(function* (threadId: string, turnId: string, detail: string) {
  const sql = yield* SqlClient.SqlClient;
  const [errand] = yield* sql<{ parentId: string; title: string }>`
    SELECT t.parent_id AS parentId, t.title
    FROM threads t
    JOIN threads p ON p.id = t.parent_id
    JOIN missions m ON m.id = t.mission_id
    WHERE t.id = ${threadId} AND t.reported_turn_id IS NOT ${turnId} AND p.state != 'Failed' AND ${isNotBeingDeletedOf(sql, "p")}
      AND NOT ${isErrandArchivedOf(sql, "t")} AND NOT ${isErrandArchivedOf(sql, "p")}
      AND ${isQuestStandingOf(sql, ["open"], "m")}`;
  if (errand === undefined) return;
  yield* insertMessage({
    fromThreadId: threadId,
    isQueued: false,
    isResult: false,
    text: `Errand "${errand.title}" (id ${threadId}) failed and sends no result.${detail}`,
    threadId: errand.parentId,
  });
});

/** The channel hears it while the quest owes it an answer: the same quests whose answers it would have posted. */
const reportQuestFailure = Effect.fnUntraced(function* (threadId: string, detail: string) {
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
    text: failedQuestTextOf(quest.title, quest.id, detail),
    threadId: channel.threadId,
  });
});

/** Reports a failed turn of an errand or a quest to the thread above. Callers run it in the failure's transaction. */
export const reportFailure = Effect.fnUntraced(function* (
  threadId: string,
  missionId: string,
  turnId: string,
  reason: string,
) {
  if ((yield* isQuestRealmArchived(missionId)) || (yield* isQuestOutpostArchived(missionId))) return;
  const kind = yield* readThreadKind(threadId);
  const detail = reason.trim() === "" ? "" : ` Reason: ${clip(reason.trim(), reasonLimit)}`;
  if (kind === "errand") yield* reportErrandFailure(threadId, turnId, detail);
  if (kind === "quest") yield* reportQuestFailure(threadId, detail);
});
