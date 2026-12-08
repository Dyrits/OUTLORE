import { Effect } from "effect";
import { SqlClient } from "effect/sql";

/** Schema migrations for Realm channels, quest answers, and forwarding (ADR 0032, ADR 0033). */
export const channelStoreMigrations = {
  "0086_realm_borderlands": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`UPDATE missions SET chronicler_channel = 'borderlands:' || realm_id WHERE chronicler_channel = 'borderlands'`;
  }),
  "0087_quest_answers": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE quest_requests (
      message_id TEXT PRIMARY KEY,
      mission_id TEXT NOT NULL,
      answered_message_id TEXT
    )`;
    yield* sql`CREATE INDEX quest_requests_open_mission
      ON quest_requests (mission_id) WHERE answered_message_id IS NULL`;
    yield* sql`CREATE TABLE quest_answers (
      message_id TEXT PRIMARY KEY,
      mission_id TEXT NOT NULL,
      reply_message_id TEXT NOT NULL,
      answers_message_id TEXT,
      read_turn_id TEXT
    )`;
    yield* sql`ALTER TABLE missions ADD COLUMN is_answering_channel INTEGER NOT NULL DEFAULT 1`;
  }),
  "0088_forwards": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE message_forwards (
      source_message_id TEXT PRIMARY KEY,
      mission_id TEXT NOT NULL,
      target_message_id TEXT NOT NULL,
      forwarded_at INTEGER NOT NULL
    )`;
    yield* sql`ALTER TABLE suggestions ADD COLUMN forward_message_id TEXT`;
  }),
};
