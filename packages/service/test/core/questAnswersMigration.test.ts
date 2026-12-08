import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { migrations } from "../../src/core/store.ts";

// Migration 0087_quest_answers: quest_requests, quest_answers, and missions.is_answering_channel (ADR 0033).

const directories: Array<string> = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const migrateUntil = (last: string) =>
  SqliteMigrator.run({
    loader: SqliteMigrator.fromRecord(Object.fromEntries(Object.entries(migrations).filter(([id]) => id <= last))),
  });

describe("migrating quest answers tables (0087)", () => {
  it.effect(
    "creates quest_requests and quest_answers, defaults is_answering_channel to 1, and leaves older messages unrecorded",
    () => {
      const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
      directories.push(directory);
      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0086_realm_borderlands");
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id)
        VALUES ('q-old', 't-old', 'Older quest', 1, 1, ${defaultRealmId})`;
        yield* sql`INSERT INTO threads (id, mission_id, state) VALUES ('t-old', 'q-old', 'Resting')`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at)
        VALUES ('m-old', 'q-old', 't-old', 'user', 'Before 0087', 1, 10)`;

        yield* migrateUntil("0087_quest_answers");

        const [mission] = yield* sql<{ isAnsweringChannel: number }>`
        SELECT is_answering_channel AS isAnsweringChannel FROM missions WHERE id = 'q-old'`;
        expect(mission?.isAnsweringChannel).toBe(1);

        const requests = yield* sql`SELECT * FROM quest_requests`;
        expect(requests).toEqual([]);

        const answers = yield* sql`SELECT * FROM quest_answers`;
        expect(answers).toEqual([]);

        const [index] = yield* sql<{ name: string }>`
        SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'quest_requests_open_mission'`;
        expect(index?.name).toBe("quest_requests_open_mission");
      }).pipe(Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })));
    },
  );
});
