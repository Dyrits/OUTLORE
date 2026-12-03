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

describe("migrating the store to top-level Realms (0085)", () => {
  it.effect(
    "seeds Iskios and places every existing Outpost and Borderlands quest under Iskios without losing data",
    () => {
      const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
      directories.push(directory);
      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* sql`INSERT INTO workspaces (id, name, path, created_at) VALUES ('w1', 'garden', '/garden', 1)`;
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at) VALUES ('m1', 't1', 'Outpost quest', 1, 1)`;
        yield* sql`INSERT INTO threads (id, mission_id, state, workspace_id) VALUES ('t1', 'm1', 'Resting', 'w1')`;
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at) VALUES ('m2', 't2', 'Borderlands quest', 2, 2)`;
        yield* sql`INSERT INTO threads (id, mission_id, state, workspace_id) VALUES ('t2', 'm2', 'Resting', NULL)`;
        yield* sql`INSERT INTO intels (id, scope, workspace_id, text, saved_at, updated_at) VALUES ('l1', 'Workspace', 'w1', 'Keep it simple', 1, 1)`;
        yield* sql`INSERT INTO connectors (id, installed_at) VALUES ('github', 1)`;
        yield* sql`INSERT INTO connector_choices (connector_id, kind, workspace_id, mission_id, choice)
          VALUES ('github', 'Outpost', 'w1', NULL, 'Off')`;

        yield* migrateUntil("0085_realms");

        expect(yield* sql`SELECT id, name, position, look, archived_at AS archivedAt FROM realms`).toEqual([
          { archivedAt: null, id: "iskios", look: "System", name: "Iskios", position: 0 },
        ]);
        expect(yield* sql`SELECT id, realm_id AS realmId, pinned_at AS pinnedAt FROM workspaces`).toEqual([
          { id: "w1", pinnedAt: null, realmId: "iskios" },
        ]);
        expect(yield* sql`SELECT id, realm_id AS realmId, pinned_at AS pinnedAt FROM missions ORDER BY id`).toEqual([
          { id: "m1", pinnedAt: null, realmId: "iskios" },
          { id: "m2", pinnedAt: null, realmId: "iskios" },
        ]);
        expect(yield* sql`SELECT id, realm_id AS realmId FROM intels`).toEqual([{ id: "l1", realmId: null }]);
        expect(
          yield* sql`SELECT kind, realm_id AS realmId, workspace_id AS workspaceId FROM connector_choices`,
        ).toEqual([{ kind: "Outpost", realmId: null, workspaceId: "w1" }]);
      }).pipe(Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })));
    },
  );
});

describe("migrating Borderlands connector choices to one per Realm (0085)", () => {
  it.effect("moves the host-wide Borderlands choices to the default Realm", () => {
    const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
    directories.push(directory);
    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* migrateUntil("0084_rename_realm_to_outpost");
      yield* sql`INSERT INTO connectors (id, installed_at) VALUES ('github', 1), ('calendar', 2)`;
      yield* sql`INSERT INTO connector_choices (connector_id, kind, choice) VALUES ('github', 'Borderlands', 'Off')`;

      yield* migrateUntil("0085_realms");

      expect(
        yield* sql`SELECT connector_id AS connectorId, kind, realm_id AS realmId, choice FROM connector_choices`,
      ).toEqual([{ choice: "Off", connectorId: "github", kind: "Borderlands", realmId: defaultRealmId }]);
    }).pipe(Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })));
  });

  it.effect("keeps one Borderlands choice for each connector and Realm", () => {
    const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
    directories.push(directory);
    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* migrateUntil("0085_realms");
      yield* sql`INSERT INTO realms (id, name, crest_hue, crest_emblem, theme_json, look, position, created_at)
        VALUES ('work', 'Work', 220, 'shield', '{}', 'Dark', 1, 1)`;
      yield* sql`INSERT INTO connectors (id, installed_at) VALUES ('github', 1)`;
      yield* sql`INSERT INTO connector_choices (connector_id, kind, realm_id, choice)
        VALUES ('github', 'Borderlands', ${defaultRealmId}, 'Off'), ('github', 'Borderlands', 'work', 'On')`;

      const duplicate = yield* sql`INSERT INTO connector_choices (connector_id, kind, realm_id, choice)
        VALUES ('github', 'Borderlands', 'work', 'Off')`.pipe(Effect.flip);

      expect(String(duplicate.cause)).toContain("UniqueViolation");
    }).pipe(Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })));
  });
});

// A store as the version before Realms left it: an Outpost beside an archived one, an open, a done and an archived quest, Chronicler's and a Companion's quests, a Ritual, a message, standing permissions at each scope, and a global lore entry.
const seedStoreBeforeRealms = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`INSERT INTO workspaces (id, name, path, created_at) VALUES ('w-live', 'garden', '/garden', 1)`;
  yield* sql`INSERT INTO workspaces (id, name, path, created_at, archived_at) VALUES ('w-attic', 'attic', '/attic', 2, 5)`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at) VALUES ('m-open', 't-open', 'Open quest', 1, 1)`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, ending, done_at) VALUES ('m-done', 't-done', 'Done quest', 1, 1, 'Fulfilled', 3)`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, ending) VALUES ('m-archived', 't-archived', 'Archived quest', 1, 1, 'Archived')`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, is_guildmaster) VALUES ('m-chronicler', 't-chronicler', 'Chronicler', 1, 1, 1)`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, is_companion) VALUES ('m-companion', 't-companion', 'Companion', 1, 1, 1)`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at) VALUES ('m-ritual', 't-ritual', 'Ritual', 1, 1)`;
  yield* sql`INSERT INTO threads (id, mission_id, state, workspace_id) VALUES
    ('t-open', 'm-open', 'Resting', 'w-live'), ('t-done', 'm-done', 'Fulfilled', 'w-live'),
    ('t-archived', 'm-archived', 'Resting', 'w-attic'), ('t-chronicler', 'm-chronicler', 'Resting', NULL),
    ('t-companion', 'm-companion', 'Resting', NULL), ('t-ritual', 'm-ritual', 'Resting', 'w-live')`;
  yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at)
    VALUES ('msg-1', 'm-open', 't-open', 'user', 'Hello', 1, 1)`;
  yield* sql`INSERT INTO rituals (id, mission_id, instruction, schedule, primary_companion, fallbacks, created_at)
    VALUES ('r-1', 'm-ritual', 'Water the garden', '{}', '{}', '[]', 1)`;
  yield* sql`INSERT INTO standing_permissions (id, mission_id, workspace_id, sentence, pattern, created_at) VALUES
    ('p-everywhere', NULL, NULL, 'Read anything', 'Read(*)', 1),
    ('p-outpost', NULL, 'w-live', 'Edit the garden', 'Edit(/garden/*)', 2),
    ('p-quest', 'm-open', NULL, 'Run the tests', 'Bash(bun test)', 3)`;
  yield* sql`INSERT INTO intels (id, scope, text, saved_at, updated_at) VALUES ('l-global', 'Global', 'Keep it simple', 1, 1)`;
});

const countedTables = [
  "workspaces",
  "missions",
  "threads",
  "messages",
  "rituals",
  "standing_permissions",
  "intels",
] as const;

const countRowsOf = Effect.fnUntraced(function* () {
  const sql = yield* SqlClient.SqlClient;
  const counts: Record<string, number> = {};
  for (const table of countedTables) {
    const [row] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM ${sql(table)}`;
    counts[table] = row?.count ?? 0;
  }
  return counts;
});

const makeStoreLayer = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
  directories.push(directory);
  return SqliteClient.layer({ filename: join(directory, "store.sqlite") });
};

describe("migrating a populated store to top-level Realms (0085)", () => {
  const withPopulatedStore = <A, E>(body: Effect.Effect<A, E, SqlClient.SqlClient>) =>
    Effect.suspend(() => body.pipe(Effect.provide(makeStoreLayer())));

  it.effect("keeps the number of rows of every table it touches", () =>
    withPopulatedStore(
      Effect.gen(function* () {
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* seedStoreBeforeRealms;
        const before = yield* countRowsOf();
        yield* migrateUntil("0085_realms");
        expect(yield* countRowsOf()).toEqual(before);
        expect(before).toMatchObject({ missions: 6, rituals: 1, standing_permissions: 3, workspaces: 2 });
      }),
    ),
  );

  it.effect("keeps standing permissions at every scope as they were", () =>
    withPopulatedStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* seedStoreBeforeRealms;
        const read = sql`SELECT id, mission_id AS missionId, workspace_id AS workspaceId, sentence, pattern
          FROM standing_permissions ORDER BY id`;
        const before = yield* read;
        yield* migrateUntil("0085_realms");
        expect(yield* read).toEqual(before);
      }),
    ),
  );

  it.effect("keeps an archived Outpost archived and places it in Iskios", () =>
    withPopulatedStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* seedStoreBeforeRealms;
        yield* migrateUntil("0085_realms");
        expect(
          yield* sql`SELECT archived_at AS archivedAt, realm_id AS realmId FROM workspaces WHERE id = 'w-attic'`,
        ).toEqual([{ archivedAt: 5, realmId: defaultRealmId }]);
      }),
    ),
  );

  it.effect("keeps a done quest and an archived quest as they ended and places them in Iskios", () =>
    withPopulatedStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* seedStoreBeforeRealms;
        yield* migrateUntil("0085_realms");
        expect(
          yield* sql`SELECT id, ending, realm_id AS realmId FROM missions WHERE id IN ('m-done', 'm-archived') ORDER BY id`,
        ).toEqual([
          { ending: "Archived", id: "m-archived", realmId: defaultRealmId },
          { ending: "Fulfilled", id: "m-done", realmId: defaultRealmId },
        ]);
      }),
    ),
  );

  it.effect("keeps Chronicler's and a Companion's quests what they were and places them in Iskios", () =>
    withPopulatedStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* seedStoreBeforeRealms;
        yield* migrateUntil("0085_realms");
        expect(
          yield* sql`SELECT id, is_guildmaster AS isChronicler, is_companion AS isCompanion, realm_id AS realmId
            FROM missions WHERE id IN ('m-chronicler', 'm-companion') ORDER BY id`,
        ).toEqual([
          { id: "m-chronicler", isChronicler: 1, isCompanion: 0, realmId: defaultRealmId },
          { id: "m-companion", isChronicler: 0, isCompanion: 1, realmId: defaultRealmId },
        ]);
      }),
    ),
  );

  it.effect("keeps a Ritual on its quest and places the quest in Iskios", () =>
    withPopulatedStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* seedStoreBeforeRealms;
        yield* migrateUntil("0085_realms");
        expect(
          yield* sql`SELECT r.id, r.instruction, m.realm_id AS realmId FROM rituals r JOIN missions m ON m.id = r.mission_id`,
        ).toEqual([{ id: "r-1", instruction: "Water the garden", realmId: defaultRealmId }]);
      }),
    ),
  );

  it.effect("starts the archived Realm records empty", () =>
    withPopulatedStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0084_rename_realm_to_outpost");
        yield* seedStoreBeforeRealms;
        yield* migrateUntil("0085_realms");
        expect(yield* sql`SELECT * FROM realm_archived_outposts`).toEqual([]);
        expect(yield* sql`SELECT * FROM realm_archived_quests`).toEqual([]);
      }),
    ),
  );
});

describe("migrating a fresh store to top-level Realms", () => {
  it.effect("seeds Iskios as the only Realm and holds nothing else", () =>
    Effect.suspend(() =>
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* SqliteMigrator.run({ loader: SqliteMigrator.fromRecord(migrations) });
        expect(yield* sql`SELECT id, name, archived_at AS archivedAt FROM realms`).toEqual([
          { archivedAt: null, id: defaultRealmId, name: "Iskios" },
        ]);
        expect(yield* countRowsOf()).toMatchObject({ missions: 0, rituals: 0, workspaces: 0 });
        expect(yield* sql`SELECT * FROM realm_archived_outposts`).toEqual([]);
      }).pipe(Effect.provide(makeStoreLayer())),
    ),
  );
});
