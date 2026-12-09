import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { insertPermission, listPermissions, readQuestion } from "../../src/policy/index.ts";
import { readChannelRequests } from "../../src/work/channelRequests.ts";
import { readGuildmaster } from "../../src/work/guildmasterPlace.ts";
import { insertQuest } from "../../src/work/missions.ts";
import { createRitual } from "../../src/work/ritualStore.ts";
import { runRitual } from "../../src/work/rituals.ts";
import { withService } from "../fixtures/service.ts";

// Task 32: ReadChannelRequests and Question.reach matching insertPermission.

const defaultChoice = { effort: "Medium" as const, harness: "claude" as const, model: "Auto" as const };

describe("channel requests and permission reach", () => {
  it.live(
    "returns questions, suggestions, budget stops, chatter holds, failures, and Ritual run approvals scoped to one channel",
    () =>
      withService(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const outpostA = WorkspaceId.make("ws-a");
          const outpostB = WorkspaceId.make("ws-b");
          yield* sql`INSERT INTO workspaces (id, name, path, created_at, realm_id) VALUES (${outpostA}, 'Forge', '/tmp/forge', 1, ${defaultRealmId})`;
          yield* sql`INSERT INTO workspaces (id, name, path, created_at, realm_id) VALUES (${outpostB}, 'Harbor', '/tmp/harbor', 2, ${defaultRealmId})`;

          const questA = yield* insertQuest(
            {
              firstMessage: "Work in Forge",
              outpost: null,
              outpostId: outpostA,
              realmId: defaultRealmId,
              shouldRememberChoices: false,
              shouldUseRealmCompanion: false,
              title: "Forge Quest",
            },
            defaultChoice,
            null,
          );
          const questB = yield* insertQuest(
            {
              firstMessage: "Work in Harbor",
              outpost: null,
              outpostId: outpostB,
              realmId: defaultRealmId,
              shouldRememberChoices: false,
              shouldUseRealmCompanion: false,
              title: "Harbor Quest",
            },
            defaultChoice,
            null,
          );
          const borderlandsQuest = yield* insertQuest(
            {
              firstMessage: "Work in Borderlands",
              outpost: null,
              realmId: defaultRealmId,
              shouldRememberChoices: false,
              shouldUseRealmCompanion: false,
              title: "Borderlands Quest",
            },
            defaultChoice,
            null,
          );

          // Channel's own question must be excluded.
          const channelA = (yield* readGuildmaster(outpostA, defaultRealmId)).value;
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, pattern, permission, asked_at, outcome)
          VALUES ('q-chan', ${channelA.missionId}, ${channelA.threadId}, 'Thread', 'Channel asks', 'cmd', 'git *', 'Run git', 5, NULL)`;

          // Open, Withdrawn, and auto-allowed questions in Forge.
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, pattern, permission, asked_at, outcome)
          VALUES ('q-open', ${questA.missionId}, ${questA.threadId}, 'Harness', 'Run deploy', 'deploy.sh', 'deploy *', 'Run deploy', 10, NULL)`;
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, pattern, permission, asked_at, outcome)
          VALUES ('q-withdrawn', ${questA.missionId}, ${questA.threadId}, 'Harness', 'Old run', 'old.sh', NULL, NULL, 11, 'Withdrawn')`;
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, pattern, permission, asked_at, outcome)
          VALUES ('q-auto', ${questA.missionId}, ${questA.threadId}, 'Harness', 'Auto', 'ls', 'ls *', 'List', 12, 'AllowedByPermission')`;

          // Question in Harbor (other Outpost) and Borderlands (no Outpost).
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, pattern, permission, asked_at, outcome)
          VALUES ('q-harbor', ${questB.missionId}, ${questB.threadId}, 'Harness', 'Harbor ask', 'h.sh', 'h *', 'Run h', 13, NULL)`;
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, pattern, permission, asked_at, outcome)
          VALUES ('q-bl', ${borderlandsQuest.missionId}, ${borderlandsQuest.threadId}, 'Harness', 'BL ask', 'b.sh', 'b *', 'Run b', 14, NULL)`;

          // Suggestion, budget stop, chatter hold, and failure in Forge.
          yield* sql`INSERT INTO suggestions (id, mission_id, thread_id, text, title, matches, asked_at, is_automatic, is_ritual)
          VALUES ('sug-1', ${questA.missionId}, ${questA.threadId}, 'Off-topic', 'New idea', '[]', 20, 0, 0)`;
          yield* sql`INSERT INTO budget_stops (id, mission_id, thread_id, reached_at)
          VALUES ('bs-1', ${questA.missionId}, ${questA.threadId}, 30)`;
          yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, title, harness, model, effort, workspace_id)
          VALUES ('t-errand', ${questA.missionId}, ${questA.threadId}, 'Failed', 'Build errand', 'claude', 'Auto', 'Medium', ${outpostA})`;
          yield* sql`UPDATE threads SET failure = 'Build broke' WHERE id = 't-errand'`;
          yield* sql`INSERT INTO chatter (first_id, second_id, count, pause_id)
          VALUES (${questA.threadId}, 't-errand', 6, 'chat-1')`;

          // Ritual run waiting for approval in Forge.
          const ritual = yield* createRitual({
            fallbacks: [],
            instruction: "Check Forge",
            originMissionId: null,
            outpost: null,
            outpostId: outpostA,
            primary: { accountId: null, effort: "Medium", harness: "claude", model: "Auto" },
            realmId: defaultRealmId,
            schedule: { _tag: "Daily", time: "09:00" },
            title: "Forge Ritual",
            workspacePath: null,
          });
          yield* runRitual(ritual.value.ritualId);
          const [runErrand] = yield* sql<{ id: string }>`
          SELECT id FROM threads WHERE mission_id = ${ritual.value.missionId} AND parent_id IS NOT NULL LIMIT 1`;
          expect(runErrand).toBeDefined();
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, pattern, permission, asked_at, outcome)
          VALUES ('q-ritual', ${ritual.value.missionId}, ${runErrand?.id ?? ""}, 'Harness', 'Ritual ask', 'check.sh', 'check *', 'Run check', 40, NULL)`;

          const forgeView = yield* readChannelRequests(defaultRealmId, outpostA);
          const tagsAndIds = forgeView.items.map((item) =>
            item._tag === "Question"
              ? `${item._tag}:${item.question.id}`
              : item._tag === "Suggestion"
                ? `${item._tag}:${item.suggestion.id}`
                : item._tag === "BudgetStop"
                  ? `${item._tag}:${item.budgetStop.id}`
                  : item._tag === "ChatterHold"
                    ? `${item._tag}:${item.chatter.id}`
                    : `${item._tag}:${item.threadId}`,
          );
          expect(tagsAndIds).toContain("Question:q-open");
          expect(tagsAndIds).toContain("Question:q-withdrawn");
          expect(tagsAndIds).toContain("Question:q-ritual");
          expect(tagsAndIds).toContain("Suggestion:sug-1");
          expect(tagsAndIds).toContain("BudgetStop:bs-1");
          expect(tagsAndIds).toContain("ChatterHold:chat-1");
          expect(tagsAndIds).toContain("Failure:t-errand");
          expect(tagsAndIds).not.toContain("Question:q-auto");
          expect(tagsAndIds).not.toContain("Question:q-chan");
          expect(tagsAndIds).not.toContain("Question:q-harbor");
          expect(tagsAndIds).not.toContain("Question:q-bl");

          // Verify Question.reach matches insertPermission for Outpost vs Borderlands vs no-pattern.
          const openQuestion = yield* readQuestion("q-open");
          expect(openQuestion?.reach).toBe("Always allow covers every quest in Forge.");
          const withdrawnQuestion = yield* readQuestion("q-withdrawn");
          expect(withdrawnQuestion?.reach).toBeNull();
          const borderlandsQuestion = yield* readQuestion("q-bl");
          expect(borderlandsQuestion?.reach).toBe("Always allow covers this quest only.");

          yield* insertPermission(questA.threadId, "Run deploy", "deploy *");
          yield* insertPermission(borderlandsQuest.threadId, "Run b", "b *");
          const permissions = yield* listPermissions;
          expect(permissions.find((permission) => permission.pattern === "deploy *")).toMatchObject({
            missionId: null,
            workspaceId: outpostA,
          });
          expect(permissions.find((permission) => permission.pattern === "b *")).toMatchObject({
            missionId: borderlandsQuest.missionId,
            workspaceId: null,
          });

          // Harbor only sees its own question.
          const harborView = yield* readChannelRequests(defaultRealmId, outpostB);
          expect(harborView.items.map((item) => (item._tag === "Question" ? item.question.id : item._tag))).toEqual([
            "q-harbor",
          ]);
        }),
      ),
  );
});
