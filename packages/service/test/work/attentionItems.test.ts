import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { readInbox, readNeedsOwnerCount } from "../../src/work/attentionItems.ts";
import { readGuildmaster } from "../../src/work/guildmasterPlace.ts";
import { closedConversation } from "../fixtures/guildmaster.ts";
import { makeOutpost, makeQuest, makeRealm } from "../fixtures/realms.ts";
import { call, withService } from "../fixtures/service.ts";

// Task 19: ReadInbox and readNeedsOwnerCount across two Realms, covering every source and exclusion.

describe("Realm attention items (ReadInbox)", () => {
  it.live(
    "returns every attention source in one Realm, excludes out-of-scope threads, and counts readNeedsOwnerCount",
    () =>
      withService(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const otherRealm = yield* makeRealm("Other");
          const outpostA = yield* makeOutpost(defaultRealmId, "harbor");
          const outpostB = yield* makeOutpost(otherRealm.id, "other-port");

          // 1. Open question on a quest in Realm A
          const qQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET title = 'Deploy quest' WHERE id = ${qQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Attention' WHERE id = ${qQuest.threadId}`;
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, kind, source, summary, details, asked_at)
          VALUES ('q-open', ${qQuest.missionId}, ${qQuest.threadId}, 'Permission', 'Tool', 'Allow deploy?', '{}', 1000)`;

          // 2. Open suggestion on a quest in Realm A
          const sQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET title = 'Triage quest' WHERE id = ${sQuest.missionId}`;
          yield* sql`INSERT INTO suggestions (id, mission_id, thread_id, text, title, matches, asked_at)
          VALUES ('s-open', ${sQuest.missionId}, ${sQuest.threadId}, 'New topic', 'Triage', '[]', 2000)`;

          // 3. BudgetHold, ChatterHold, MissingFolder, Failure in Realm A
          const budgetQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET title = 'Budget quest', last_activity_at = 3000 WHERE id = ${budgetQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Attention', blocker = 'Budget' WHERE id = ${budgetQuest.threadId}`;

          const chatterQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET title = 'Chatter quest', last_activity_at = 4000 WHERE id = ${chatterQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Attention', blocker = 'Chatter' WHERE id = ${chatterQuest.threadId}`;

          const missingQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET title = 'Missing quest', last_activity_at = 5000 WHERE id = ${missingQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Attention', blocker = 'MissingWorkspace' WHERE id = ${missingQuest.threadId}`;

          const failedQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET title = 'Failed quest', last_activity_at = 6000 WHERE id = ${failedQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Failed', failure = 'Usage limit reached' WHERE id = ${failedQuest.threadId}`;

          // 4. Unread agent replies on an Outpost channel in Realm A
          const channelA = (yield* readGuildmaster(outpostA)).value;
          yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-c1', ${channelA.missionId}, ${channelA.threadId}, 'agent', 'First reply', 1, 7000, 0)`;
          yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-c2', ${channelA.missionId}, ${channelA.threadId}, 'agent', 'Second reply', 2, 7500, 0)`;
          // The owner's own later message is not what waits to be read.
          yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-c3', ${channelA.missionId}, ${channelA.threadId}, 'user', 'My own note', 3, 7600, 0)`;

          // 5. Ritual run waiting for approval and another Ritual run that failed
          const ritual = yield* call({
            _tag: "CreateRitual",
            fallbacks: [],
            instruction: "Check logs",
            primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
            requestId: crypto.randomUUID(),
            schedule: { _tag: "Daily", time: "09:00" },
            title: "Daily logs",
            workspacePath: null,
          });
          yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, title)
          VALUES ('run-ask', ${ritual.missionId}, ${ritual.threadId}, 'Attention', 'Run waiting')`;
          yield* sql`INSERT INTO questions (id, mission_id, thread_id, kind, source, summary, details, asked_at)
          VALUES ('q-ritual', ${ritual.missionId}, 'run-ask', 'Permission', 'Tool', 'Approve run?', '{}', 8000)`;
          yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, title)
          VALUES ('run-fail', ${ritual.missionId}, ${ritual.threadId}, 'Failed', 'Run failed')`;
          yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-rf', ${ritual.missionId}, 'run-fail', 'user', 'Run start', 1, 8500, 0)`;

          // Exclusions: ended quest, deleting quest, Companion quest, global Chronicler, other Realm quest
          const endedQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET ending = 'Fulfilled' WHERE id = ${endedQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Failed' WHERE id = ${endedQuest.threadId}`;

          const deletingQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE threads SET state = 'Failed', is_deleting = 1 WHERE id = ${deletingQuest.threadId}`;

          const companionQuest = yield* makeQuest(defaultRealmId, outpostA);
          yield* sql`UPDATE missions SET is_companion = 1 WHERE id = ${companionQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Failed' WHERE id = ${companionQuest.threadId}`;

          const global = yield* closedConversation;
          yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-global', ${global.missionId}, ${global.threadId}, 'agent', 'Global note', 1, 9000, 0)`;

          const archivedOutpost = yield* makeOutpost(defaultRealmId, "old-port");
          const archivedChannel = (yield* readGuildmaster(archivedOutpost)).value;
          yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-archived-channel', ${archivedChannel.missionId}, ${archivedChannel.threadId}, 'agent', 'Stale note', 1, 9200, 0)`;
          yield* sql`UPDATE workspaces SET archived_at = 9300 WHERE id = ${archivedOutpost}`;

          const otherQuest = yield* makeQuest(otherRealm.id, outpostB);
          yield* sql`UPDATE missions SET title = 'Other failed', last_activity_at = 9500 WHERE id = ${otherQuest.missionId}`;
          yield* sql`UPDATE threads SET state = 'Failed' WHERE id = ${otherQuest.threadId}`;

          const inboxA = yield* call({ _tag: "ReadInbox", realmId: defaultRealmId });
          expect(
            inboxA.rows.map((row) => ({
              count: row.count,
              kind: row.kind,
              targetKind: row.targetKind,
              title: row.title,
            })),
          ).toEqual([
            { count: 1, kind: "Failure", targetKind: "Errand", title: "Run failed" },
            { count: 1, kind: "Question", targetKind: "Errand", title: "Run waiting" },
            { count: 2, kind: "Unread", targetKind: "Channel", title: "harbor" },
            { count: 1, kind: "Failure", targetKind: "Quest", title: "Failed quest" },
            { count: 1, kind: "MissingFolder", targetKind: "Quest", title: "Missing quest" },
            { count: 1, kind: "ChatterHold", targetKind: "Quest", title: "Chatter quest" },
            { count: 1, kind: "BudgetHold", targetKind: "Quest", title: "Budget quest" },
            { count: 1, kind: "Suggestion", targetKind: "Quest", title: "Triage quest" },
            { count: 1, kind: "Question", targetKind: "Quest", title: "Deploy quest" },
          ]);
          const unreadRow = inboxA.rows.find((row) => row.kind === "Unread");
          expect(unreadRow?.messageId).toBe("msg-c2");
          expect(unreadRow?.outpostId).toBe(outpostA);
          // Each row carries the words it is about, and a hold has none.
          const previewOf = (title: string) => inboxA.rows.find((row) => row.title === title)?.preview;
          expect(unreadRow?.preview).toBe("Second reply");
          expect(previewOf("Deploy quest")).toBe("Allow deploy?");
          expect(previewOf("Triage quest")).toBe("New topic");
          expect(previewOf("Failed quest")).toBe("Usage limit reached");
          expect(previewOf("Budget quest")).toBeNull();
          expect(inboxA.rows.find((row) => row.title === "Deploy quest")?.questionId).toBe("q-open");
          expect(inboxA.rows.find((row) => row.title === "Run waiting")?.questionId).toBe("q-ritual");

          // readNeedsOwnerCount excludes Unread (9 total - 1 Unread = 8).
          expect(yield* readNeedsOwnerCount(defaultRealmId)).toBe(8);

          // Other Realm sees only its own Failure row.
          const inboxB = yield* readInbox(otherRealm.id);
          expect(inboxB.rows.map((row) => ({ kind: row.kind, title: row.title }))).toEqual([
            { kind: "Failure", title: "Other failed" },
          ]);
          expect(yield* readNeedsOwnerCount(otherRealm.id)).toBe(1);

          // Marking the channel read removes its Unread row.
          yield* call({ _tag: "MarkThreadRead", threadId: channelA.threadId });
          const afterRead = yield* call({ _tag: "ReadInbox", realmId: defaultRealmId });
          expect(afterRead.rows.some((row) => row.kind === "Unread")).toBe(false);
          expect(yield* readNeedsOwnerCount(defaultRealmId)).toBe(8);
        }),
      ),
  );

  it.live("exposes distinct suggestionId values and classifies channel child threads as Errand", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const outpostA = yield* makeOutpost(defaultRealmId, "harbor");
        const channelA = (yield* readGuildmaster(outpostA)).value;
        const quest = yield* makeQuest(defaultRealmId, outpostA);
        yield* sql`INSERT INTO suggestions (id, mission_id, thread_id, text, title, matches, asked_at)
          VALUES ('sug-1', ${quest.missionId}, ${quest.threadId}, 'First', 'One', '[]', 1000),
                 ('sug-2', ${quest.missionId}, ${quest.threadId}, 'Second', 'Two', '[]', 1100)`;

        // Open a child thread beneath the channel's top thread with an unread agent reply.
        yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, harness, model, effort, workspace_id, title)
          VALUES ('t-channel-child', ${channelA.missionId}, ${channelA.threadId}, 'Resting', 'claude', 'default', 'default', ${outpostA}, 'Side errand')`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-child-1', ${channelA.missionId}, 't-channel-child', 'agent', ${"Done. ".repeat(100)}, 1, 2000, 0)`;

        const inbox = yield* readInbox(defaultRealmId);
        const suggestions = inbox.rows.filter((row) => row.kind === "Suggestion");
        expect(suggestions.map((row) => row.suggestionId)).toEqual(["sug-2", "sug-1"]);

        const childRow = inbox.rows.find((row) => row.threadId === "t-channel-child");
        expect(childRow).toMatchObject({
          kind: "Unread",
          targetKind: "Errand",
          title: "Side errand",
        });
        // A row carries the start of its words, not all of them.
        expect(childRow?.preview).toBe("Done. ".repeat(40));
      }),
    ),
  );
});
