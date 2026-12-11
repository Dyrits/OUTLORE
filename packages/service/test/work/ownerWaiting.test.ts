import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, MissionId, ThreadId, type WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { readInbox } from "../../src/work/attentionItems.ts";
import { readChannelRequests } from "../../src/work/channelRequests.ts";
import { readGuildmaster } from "../../src/work/guildmasterPlace.ts";
import { makeOutpost, makeQuest } from "../fixtures/realms.ts";
import { withService } from "../fixtures/service.ts";

// What waits on the owner, read as the Inbox of a Realm and as the requests of one Outpost's Channel: each case below
// gets a quest of its own in one Outpost, and says what each of the two lists for it.

type Quest = { readonly missionId: MissionId; readonly threadId: ThreadId };

type Case = {
  readonly channel: ReadonlyArray<string>;
  readonly inbox: ReadonlyArray<string>;
  readonly name: string;
  readonly seed: (sql: SqlClient.SqlClient, quest: Quest, outpostId: WorkspaceId) => Effect.Effect<unknown, unknown>;
};

const askQuestion = (sql: SqlClient.SqlClient, quest: Quest, threadId: string = quest.threadId) =>
  sql`INSERT INTO questions (id, mission_id, thread_id, kind, source, summary, details, asked_at)
    VALUES (${`q-${threadId}`}, ${quest.missionId}, ${threadId}, 'Permission', 'Tool', 'Allow?', '{}', 1000)`;

const suggest = (sql: SqlClient.SqlClient, quest: Quest) =>
  sql`INSERT INTO suggestions (id, mission_id, thread_id, text, title, matches, asked_at)
    VALUES (${`s-${quest.threadId}`}, ${quest.missionId}, ${quest.threadId}, 'New topic', 'Triage', '[]', 2000)`;

const hold = (sql: SqlClient.SqlClient, threadId: string, blocker: string) =>
  sql`UPDATE threads SET state = 'Attention', blocker = ${blocker} WHERE id = ${threadId}`;

const fail = (sql: SqlClient.SqlClient, threadId: string) =>
  sql`UPDATE threads SET state = 'Failed', failure = 'Broke' WHERE id = ${threadId}`;

const addErrand = (sql: SqlClient.SqlClient, quest: Quest, outpostId: WorkspaceId, id: string) =>
  sql`INSERT INTO threads (id, mission_id, parent_id, state, title, harness, model, effort, workspace_id)
    VALUES (${id}, ${quest.missionId}, ${quest.threadId}, 'Resting', 'Errand', 'claude', 'Auto', 'Medium', ${outpostId})`;

const cases: ReadonlyArray<Case> = [
  {
    channel: ["Question"],
    inbox: ["Question"],
    name: "a pending question",
    seed: (sql, quest) => askQuestion(sql, quest),
  },
  { channel: ["Suggestion"], inbox: ["Suggestion"], name: "a pending suggestion", seed: suggest },
  {
    channel: ["BudgetStop"],
    inbox: ["BudgetHold"],
    name: "a budget stop holding the thread",
    seed: (sql, quest) =>
      Effect.andThen(
        hold(sql, quest.threadId, "Budget"),
        sql`INSERT INTO budget_stops (id, mission_id, thread_id, reached_at)
          VALUES ('stop', ${quest.missionId}, ${quest.threadId}, 3000)`,
      ),
  },
  {
    channel: ["ChatterHold"],
    inbox: ["ChatterHold"],
    name: "a chatter hold",
    seed: (sql, quest, outpostId) =>
      Effect.gen(function* () {
        yield* addErrand(sql, quest, outpostId, "chatting");
        yield* hold(sql, quest.threadId, "Chatter");
        yield* sql`INSERT INTO chatter (first_id, second_id, count, pause_id)
          VALUES (${quest.threadId}, 'chatting', 6, 'pause')`;
      }),
  },
  {
    channel: [],
    inbox: ["MissingFolder"],
    name: "a missing folder, which only the Inbox lists",
    seed: (sql, quest) => hold(sql, quest.threadId, "MissingWorkspace"),
  },
  { channel: ["Failure"], inbox: ["Failure"], name: "a failed turn", seed: (sql, quest) => fail(sql, quest.threadId) },
  {
    channel: [],
    inbox: [],
    name: "a failed errand the owner archived",
    seed: (sql, quest, outpostId) =>
      Effect.gen(function* () {
        yield* addErrand(sql, quest, outpostId, "archived-errand");
        yield* fail(sql, "archived-errand");
        yield* sql`UPDATE threads SET archived_at = 1 WHERE id = 'archived-errand'`;
      }),
  },
  {
    // Ending a quest withdraws its questions, so only a row seeded this way is left pending on one.
    channel: ["Question"],
    inbox: [],
    name: "a question left on a quest marked done",
    seed: (sql, quest) =>
      Effect.andThen(
        askQuestion(sql, quest),
        sql`UPDATE missions SET ending = 'Fulfilled' WHERE id = ${quest.missionId}`,
      ),
  },
  {
    channel: [],
    inbox: [],
    name: "a suggestion and a failure on a quest marked done",
    seed: (sql, quest) =>
      Effect.gen(function* () {
        yield* suggest(sql, quest);
        yield* fail(sql, quest.threadId);
        yield* sql`UPDATE missions SET ending = 'Fulfilled' WHERE id = ${quest.missionId}`;
      }),
  },
  {
    channel: [],
    inbox: [],
    name: "a question on a quest being deleted",
    seed: (sql, quest) =>
      Effect.andThen(
        askQuestion(sql, quest),
        sql`UPDATE threads SET is_deleting = 1 WHERE mission_id = ${quest.missionId}`,
      ),
  },
  {
    channel: ["Question"],
    inbox: [],
    name: "a Companion's pending question, which only the Channel lists",
    seed: (sql, quest) =>
      Effect.gen(function* () {
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id, is_companion)
          VALUES ('companion', 'companion-thread', 'Companion', 1, 1, ${defaultRealmId}, 1)`;
        yield* sql`INSERT INTO threads (id, mission_id, state, title) VALUES ('companion-thread', 'companion', 'Resting', 'Companion')`;
        yield* sql`INSERT INTO companion_threads (parent_thread_id, harness, account_key, model, thread_id, mission_id)
          VALUES (${quest.threadId}, 'claude', '-', 'Auto', 'companion-thread', 'companion')`;
        yield* askQuestion(sql, {
          missionId: MissionId.make("companion"),
          threadId: ThreadId.make("companion-thread"),
        });
      }),
  },
];

const channelTagsOf = (items: ReadonlyArray<{ readonly _tag: string; readonly threadId: ThreadId }>, id: ThreadId) =>
  items.filter((item) => item.threadId === id).map((item) => item._tag);

describe("what waits on the owner, in the Inbox and in the Channel", () => {
  it.live("lists each case in both as its row says", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const outpostId = yield* makeOutpost(defaultRealmId, "harbor");
        const seeded: Array<{ readonly quest: Quest; readonly row: Case }> = [];
        for (const row of cases) {
          const quest = yield* makeQuest(defaultRealmId, outpostId);
          yield* row.seed(sql, quest, outpostId);
          seeded.push({ quest, row });
        }

        const inbox = (yield* readInbox(defaultRealmId)).rows;
        const channel = (yield* readChannelRequests(defaultRealmId, outpostId)).items;
        const listed = seeded.map(({ quest, row }) => ({
          channel: channelTagsOf(channel, quest.threadId),
          inbox: inbox.filter((item) => item.threadId === quest.threadId).map((item) => item.kind),
          name: row.name,
        }));
        const errandRows = [...inbox, ...channel].filter((item) => item.threadId === ThreadId.make("archived-errand"));

        expect(listed).toEqual(
          cases.map(({ channel: tags, inbox: kinds, name }) => ({ channel: tags, inbox: kinds, name })),
        );
        expect(errandRows).toEqual([]);
      }),
    ),
  );

  it.live("lists a Borderlands Channel's own question in the Inbox and not among its requests", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const channel = (yield* readGuildmaster(null, defaultRealmId)).value;
        yield* askQuestion(sql, channel);

        const inbox = (yield* readInbox(defaultRealmId)).rows;
        expect(inbox.map((item) => [item.kind, item.targetKind])).toEqual([["Question", "Channel"]]);
        expect((yield* readChannelRequests(defaultRealmId, null)).items).toEqual([]);
      }),
    ),
  );

  it.live("leaves out of both what an archived Outpost holds", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const outpostId = yield* makeOutpost(defaultRealmId, "closed");
        const quest = yield* makeQuest(defaultRealmId, outpostId);
        yield* askQuestion(sql, quest);
        yield* sql`UPDATE workspaces SET archived_at = 1 WHERE id = ${outpostId}`;

        expect((yield* readInbox(defaultRealmId)).rows).toEqual([]);
        expect((yield* readChannelRequests(defaultRealmId, outpostId)).items).toEqual([]);
      }),
    ),
  );
});
