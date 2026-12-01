import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { migrations } from "../../src/core/store.ts";

// Migrations from 0084 onward on a database that already holds data.

const directories: Array<string> = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const migrateUntil = (last: string) =>
  SqliteMigrator.run({
    loader: SqliteMigrator.fromRecord(Object.fromEntries(Object.entries(migrations).filter(([id]) => id <= last))),
  });

describe("migrating persisted realm literals to outpost (0084)", () => {
  it.effect(
    "rewrites connector choices, mention tokens, background check-ins, and archive/path schema without losing data",
    () => {
      const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
      directories.push(directory);
      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0083_companion_frames");
        yield* sql`INSERT INTO workspaces (id, name, path, created_at) VALUES ('w1', 'garden', '/garden', 1)`;
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at) VALUES ('m1', 't1', 'Quest', 1, 1)`;
        yield* sql`INSERT INTO threads (id, mission_id, state, workspace_id) VALUES ('t1', 'm1', 'Resting', 'w1')`;
        yield* sql`INSERT INTO connectors (id, installed_at) VALUES ('github', 1)`;
        yield* sql`INSERT INTO connector_choices (connector_id, kind, workspace_id, mission_id, choice)
        VALUES ('github', 'Realm', 'w1', NULL, 'Off')`;
        yield* sql`INSERT INTO connector_choices (connector_id, kind, workspace_id, mission_id, choice)
        VALUES ('github', 'Borderlands', NULL, NULL, 'On')`;
        yield* sql`INSERT INTO realm_archived_quests (workspace_id, mission_id, previous_ending)
        VALUES ('w1', 'm1', NULL)`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, realm_path)
        VALUES ('msg1', 'm1', 't1', 'owner', '#realm:w1 check #realm:w2 and literal#realm:w3', 1, 10, '/garden')`;
        yield* sql`INSERT INTO suggestions (id, mission_id, thread_id, text, title, matches, asked_at, realm_path)
        VALUES ('s1', 'm1', 't1', 'Look at #realm:w1', 'Quest', '[]', 10, '/garden')`;
        yield* sql`INSERT INTO settings (key, value) VALUES ('settings', ${JSON.stringify({
          backgroundCheckIns: { isEnabled: true, realmIds: ["w1"] },
        })})`;

        yield* migrateUntil("0084_rename_realm_to_outpost");

        expect(
          yield* sql`SELECT kind, workspace_id AS workspaceId, choice FROM connector_choices ORDER BY kind`,
        ).toEqual([
          { choice: "On", kind: "Borderlands", workspaceId: null },
          { choice: "Off", kind: "Outpost", workspaceId: "w1" },
        ]);
        expect(
          yield* sql`SELECT name FROM sqlite_master WHERE type = 'index' AND name IN ('connector_choices_realm', 'connector_choices_outpost')`,
        ).toEqual([{ name: "connector_choices_outpost" }]);
        expect(
          yield* sql`SELECT workspace_id AS workspaceId, mission_id AS missionId FROM outpost_archived_quests`,
        ).toEqual([{ missionId: "m1", workspaceId: "w1" }]);
        expect(yield* sql`SELECT text, outpost_path AS outpostPath FROM messages WHERE id = 'msg1'`).toEqual([
          { outpostPath: "/garden", text: "#outpost:w1 check #outpost:w2 and literal#realm:w3" },
        ]);
        expect(yield* sql`SELECT text, outpost_path AS outpostPath FROM suggestions WHERE id = 's1'`).toEqual([
          { outpostPath: "/garden", text: "Look at #outpost:w1" },
        ]);
        expect(
          yield* sql`SELECT m.id FROM messages_fts JOIN messages m ON m.rowid = messages_fts.rowid WHERE messages_fts MATCH 'outpost'`,
        ).toEqual([{ id: "msg1" }]);
        const [settingsRow] = yield* sql<{ value: string }>`SELECT value FROM settings WHERE key = 'settings'`;
        expect(JSON.parse(settingsRow?.value ?? "{}")).toEqual({
          backgroundCheckIns: { isEnabled: true, outpostIds: ["w1"] },
        });
      }).pipe(Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })));
    },
  );
});
