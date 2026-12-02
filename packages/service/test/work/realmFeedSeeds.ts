import type { RealmId, ThreadState } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { createRealm } from "../../src/work/realms.ts";

// Rows the Realm activity and Chronicle tests put in a store, one call per row, so each test shows only what it is about.

/** Makes a second active Realm named Work, beside the default one. */
export const makeWorkRealm = createRealm({
  _tag: "CreateRealm",
  crest: { emblem: "shield", hue: 220 },
  look: "Dark",
  name: "Work",
  theme: { _tag: "Classic", name: "Flexoki" },
});

/** Opens an Outpost with a name in a Realm. */
export const seedOutpost = Effect.fnUntraced(function* (id: string, name: string, realmId: RealmId, createdAt = 1) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`INSERT INTO workspaces (id, name, path, created_at, realm_id) VALUES (${id}, ${name}, NULL, ${createdAt}, ${realmId})`;
});

/** What a quest's rows hold beyond its id, Realm and top thread's state. */
export type SeedQuestOptions = {
  readonly createdAt?: number;
  readonly ending?: "Archived" | "Fulfilled" | null;
  readonly isChronicler?: boolean;
  readonly isCompanion?: boolean;
  readonly isDeleting?: boolean;
  readonly lastActivityAt?: number;
  readonly outpostId?: string | null;
  readonly state?: ThreadState;
};

/** Opens a quest in a Realm with its top thread, which takes the quest's id with a `t-` prefix, and returns that thread's id. */
export const seedQuest = Effect.fnUntraced(function* (id: string, realmId: RealmId, options: SeedQuestOptions = {}) {
  const sql = yield* SqlClient.SqlClient;
  const topThreadId = `t-${id}`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id, ending, is_guildmaster, is_companion)
    VALUES (${id}, ${topThreadId}, ${`Quest ${id}`}, ${options.createdAt ?? 1}, ${options.lastActivityAt ?? 10}, ${realmId},
      ${options.ending ?? null}, ${options.isChronicler === true ? 1 : 0}, ${options.isCompanion === true ? 1 : 0})`;
  yield* sql`INSERT INTO threads (id, mission_id, state, workspace_id, title, is_deleting)
    VALUES (${topThreadId}, ${id}, ${options.state ?? "Resting"}, ${options.outpostId ?? null}, ${`Quest ${id}`},
      ${options.isDeleting === true ? 1 : 0})`;
  return topThreadId;
});

/** What an errand's row holds beyond its id and quest. */
export type SeedErrandOptions = {
  readonly archivedAt?: number | null;
  readonly isDeleting?: boolean;
  readonly outpostId?: string | null;
  readonly state?: ThreadState;
};

/** Opens an errand beneath a quest's top thread and returns its id. */
export const seedErrand = Effect.fnUntraced(function* (id: string, missionId: string, options: SeedErrandOptions = {}) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, workspace_id, title, archived_at, is_deleting)
    VALUES (${id}, ${missionId}, ${`t-${missionId}`}, ${options.state ?? "Resting"}, ${options.outpostId ?? null},
      ${`Errand ${id}`}, ${options.archivedAt ?? null}, ${options.isDeleting === true ? 1 : 0})`;
  return id;
});

/** Puts a question to the owner in a thread, still open unless an outcome is given. */
export const seedQuestion = Effect.fnUntraced(function* (
  id: string,
  missionId: string,
  threadId: string,
  askedAt: number,
  outcome: string | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`INSERT INTO questions (id, mission_id, thread_id, source, summary, details, asked_at, outcome)
    VALUES (${id}, ${missionId}, ${threadId}, 'Harness', 'Run', 'Approve?', ${askedAt}, ${outcome})`;
});

/** Records a turn of a thread, still running unless it has ended. */
export const seedTurn = Effect.fnUntraced(function* (
  id: string,
  threadId: string,
  startedAt: number,
  status: "running" | "completed" = "running",
) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`INSERT INTO turns (id, thread_id, status, started_at) VALUES (${id}, ${threadId}, ${status}, ${startedAt})`;
});

/** Records a message sent in a thread. */
export const seedMessage = Effect.fnUntraced(function* (
  id: string,
  missionId: string,
  threadId: string,
  sentAt: number,
  senderKind: "agent" | "user" = "agent",
) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{
    next: number;
  }>`SELECT COALESCE(MAX(sequence), 0) + 1 AS next FROM messages WHERE thread_id = ${threadId}`;
  yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at)
    VALUES (${id}, ${missionId}, ${threadId}, ${senderKind}, 'text', ${row?.next ?? 1}, ${sentAt})`;
});

/** Records that a quest was moved into an Outpost at a time. */
export const seedMove = Effect.fnUntraced(function* (id: string, missionId: string, toOutpostId: string, at: number) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`INSERT INTO quest_moves (id, mission_id, from_workspace_id, to_workspace_id, at)
    VALUES (${id}, ${missionId}, NULL, ${toOutpostId}, ${at})`;
});
