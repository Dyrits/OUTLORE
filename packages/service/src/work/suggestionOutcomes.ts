import type { RealmId, Suggestion, SuggestionOutcome } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { recordResolvedCard } from "./guildmasterCards.ts";
import { insertMission } from "./missions.ts";
import { placeQuestOrigin } from "./questOrigins.ts";
import { proposeTitle, titleOf } from "./titles.ts";

// Where an off-topic request goes (thread-tree): the quests the owner's choice, or the setting, opens for it.

/** Where an off-topic request went, as the suggesting thread is told and its conversation links to. */
export type Resolution = {
  readonly outcome: SuggestionOutcome;
  readonly targetMissionId: string | null;
  readonly targetThreadId: string | null;
  readonly targetTitle: string | null;
};

/** The resolution of a suggestion whose turn ended before the owner chose. */
export const withdrawn: Resolution = {
  outcome: "Withdrawn",
  targetMissionId: null,
  targetThreadId: null,
  targetTitle: null,
};

/**
 * Opens a mission with only the off-topic part, under the proposed title, with no workspace unless the owner chose an
 * outpost. An anchored quest hangs from that message, which moves into its channel when asked.
 */
export const openMission = Effect.fnUntraced(function* (
  mission: Omit<Parameters<typeof insertMission>[0], "anchorMessageId" | "shouldRememberChoices"> & {
    readonly anchor?: { readonly isMovedToChannel: boolean; readonly messageId: string } | null;
    readonly title: string;
  },
) {
  const sql = yield* SqlClient.SqlClient;
  const { anchor = null, title, ...recorded } = mission;
  const started = yield* insertMission({ ...recorded, anchorMessageId: anchor?.messageId ?? null });
  if (titleOf(title) !== "") yield* proposeTitle(started.missionId, title);
  if (anchor?.isMovedToChannel === true) yield* placeQuestOrigin(started.threadId);
  const [row] = yield* sql<{ title: string }>`SELECT title FROM missions WHERE id = ${started.missionId}`;
  return {
    outcome: "MovedToMission",
    targetMissionId: started.missionId,
    targetThreadId: started.threadId,
    targetTitle: row?.title ?? title,
  } satisfies Resolution;
});

/** The owner's latest message in a thread, which a quest opened from its channel hangs from. */
export const readLatestOwnerMessage = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [latest] = yield* sql<{ id: string }>`
    SELECT id FROM messages WHERE thread_id = ${threadId} AND sender_kind = 'user'
    ORDER BY sequence DESC LIMIT 1`;
  return latest?.id ?? null;
});

/** With the setting on and nothing matching, the new mission opens without asking. */
export const openWithoutAsking = Effect.fnUntraced(function* (threadId: string, text: string, title: string) {
  const sql = yield* SqlClient.SqlClient;
  const resolution = yield* sql.withTransaction(
    Effect.gen(function* () {
      const [thread] = yield* sql<Pick<Suggestion, "model" | "effort" | "harness" | "accountId">>`
          SELECT model, effort, harness, account_id AS accountId FROM threads WHERE id = ${threadId}`;
      const opened = yield* openMission({
        choice: {
          accountId: thread?.accountId ?? null,
          effort: thread?.effort ?? "default",
          harness: thread?.harness ?? null,
          model: thread?.model ?? "default",
        },
        text,
        title,
      });
      yield* recordResolvedCard({
        callerId: threadId,
        isRitual: false,
        outpostPath: null,
        target: { missionId: opened.targetMissionId, threadId: opened.targetThreadId, title: opened.targetTitle },
        text,
        title,
      });
      return opened;
    }),
  );
  return resolution;
});

/** Opens a quest directly from an outpost or Borderlands channel, anchored to the owner's latest message with no second bubble. */
export const openFromChannel = Effect.fnUntraced(function* (
  threadId: string,
  text: string,
  title: string,
  outpostId: string | null,
  realmId: RealmId | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql.withTransaction(
    Effect.gen(function* () {
      const [channel] = yield* sql<
        Pick<Suggestion, "model" | "effort" | "harness" | "accountId"> & {
          backups: string;
          permissionMode: string | null;
        }
      >`SELECT model, effort, harness, account_id AS accountId, backups, permission_mode AS permissionMode
          FROM threads WHERE id = ${threadId}`;
      const anchorId = yield* readLatestOwnerMessage(threadId);
      const opened = yield* openMission({
        anchor: anchorId === null ? null : { isMovedToChannel: true, messageId: anchorId },
        channelStack:
          channel === undefined ? null : { backups: channel.backups, permissionMode: channel.permissionMode },
        choice: {
          accountId: channel?.accountId ?? null,
          effort: channel?.effort ?? "default",
          harness: channel?.harness ?? null,
          model: channel?.model ?? "default",
        },
        outpostId,
        realmId,
        text,
        title,
      });
      return opened;
    }),
  );
});
