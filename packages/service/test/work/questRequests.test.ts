import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { deleteThread, previewDeletion } from "../../src/work/deleting.ts";
import { readGuildmaster } from "../../src/work/guildmasterPlace.ts";
import { insertMessage, insertUserMessage } from "../../src/work/messaging.ts";
import { insertQuest } from "../../src/work/missions.ts";
import { removeQueuedMessage } from "../../src/work/queuedMessages.ts";
import { createRitual } from "../../src/work/ritualStore.ts";
import { runRitual } from "../../src/work/rituals.ts";
import { openThreadByOwner } from "../../src/work/tree.ts";
import { withService } from "../fixtures/service.ts";

// Task 28: every owner message to a non-Ritual owner quest's top thread is recorded in quest_requests.

const defaultChoice = { effort: "Medium" as const, harness: "claude" as const, model: "Auto" as const };

describe("recording quest requests", () => {
  it.live(
    "records first and follow-up owner messages on a quest top thread and ignores errands, channels, and conversation-only messages",
    () =>
      withService(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const started = yield* insertQuest(
            {
              firstMessage: "First question",
              outpost: null,
              realmId: defaultRealmId,
              shouldRememberChoices: false,
              shouldUseRealmCompanion: false,
              title: "Build the thing",
            },
            defaultChoice,
            null,
          );
          const followUp = yield* insertUserMessage(started.threadId, "Follow-up question", false);
          yield* insertMessage({
            fromThreadId: null,
            isConversationOnly: true,
            isQueued: false,
            isResult: false,
            text: "Conversation only note",
            threadId: started.threadId,
          });

          // Errand message must not be recorded.
          const errand = yield* openThreadByOwner(started.threadId, "Errand task", defaultChoice, false);
          yield* insertUserMessage(errand.value.threadId, "Errand follow-up", false);

          // Channel message must not be recorded.
          const borderlands = (yield* readGuildmaster(null, defaultRealmId)).value;
          yield* insertUserMessage(borderlands.threadId, "Channel message", false);

          const rows = yield* sql<{ messageId: string; missionId: string; answeredMessageId: string | null }>`
          SELECT message_id AS messageId, mission_id AS missionId, answered_message_id AS answeredMessageId
          FROM quest_requests ORDER BY rowid ASC`;
          expect(rows).toEqual([
            { answeredMessageId: null, messageId: started.messageId, missionId: started.missionId },
            { answeredMessageId: null, messageId: followUp.value.messageId, missionId: started.missionId },
          ]);
        }),
      ),
  );

  it.live(
    "removes a quest request when a queued message is removed and deletes request and answer rows when the quest is deleted",
    () =>
      withService(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const started = yield* insertQuest(
            {
              firstMessage: "Opening",
              outpost: null,
              realmId: defaultRealmId,
              shouldRememberChoices: false,
              shouldUseRealmCompanion: false,
              title: "Queued and deleted",
            },
            defaultChoice,
            null,
          );
          const queued = yield* insertUserMessage(started.threadId, "Queued follow-up", true);
          expect(
            yield* sql<{
              messageId: string;
            }>`SELECT message_id AS messageId FROM quest_requests WHERE mission_id = ${started.missionId}`,
          ).toHaveLength(2);

          yield* removeQueuedMessage(queued.value.messageId);
          expect(
            yield* sql<{
              messageId: string;
            }>`SELECT message_id AS messageId FROM quest_requests WHERE mission_id = ${started.missionId}`,
          ).toEqual([{ messageId: started.messageId }]);

          // Seed a quest_answers row to verify quest deletion cleans both tables.
          yield* sql`INSERT INTO quest_answers (message_id, mission_id, reply_message_id, answers_message_id, read_turn_id)
          VALUES ('ans-1', ${started.missionId}, 'rep-1', NULL, NULL)`;

          const preview = yield* previewDeletion(started.threadId);
          yield* deleteThread(started.threadId, preview.confirmation);

          expect(yield* sql`SELECT * FROM quest_requests WHERE mission_id = ${started.missionId}`).toEqual([]);
          expect(yield* sql`SELECT * FROM quest_answers WHERE mission_id = ${started.missionId}`).toEqual([]);
        }),
      ),
  );

  it.live("does not record quest requests for Rituals or Ritual runs", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const created = yield* createRitual({
          fallbacks: [],
          instruction: "Check status",
          originMissionId: null,
          outpost: null,
          primary: { accountId: null, effort: "Medium", harness: "claude", model: "Auto" },
          realmId: defaultRealmId,
          schedule: { _tag: "Daily", time: "09:00" },
          title: "Daily check",
          workspacePath: null,
        });
        yield* runRitual(created.value.ritualId);
        expect(yield* sql`SELECT * FROM quest_requests`).toEqual([]);
      }),
    ),
  );
});
