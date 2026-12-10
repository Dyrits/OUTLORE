import { existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { migrateStore, migrations, storeLayer } from "../../src/core/store.ts";
import { backUpStore } from "../../src/core/storeProtection.ts";
import { temporary } from "../fixtures/service.ts";

// What the store does before migrating an existing file: a back-up under its schema version, and a refusal of a store newer than the release.

const newest = Math.max(...Object.keys(migrations).map((key) => Number.parseInt(key, 10)));

/** Opens a store as an older release left it: migrated up to the key, with a quest row to find again. */
const leaveStoreAt = (filename: string, last: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* SqliteMigrator.run({
      loader: SqliteMigrator.fromRecord(Object.fromEntries(Object.entries(migrations).filter(([key]) => key <= last))),
    });
    yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at)
      VALUES ('kept', 'kept-thread', 'Kept', 1, 1)`;
  }).pipe(Effect.provide(SqliteClient.layer({ filename })));

/** The highest migration the store file records, read without migrating it. */
const appliedOf = (filename: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{ id: number }>`SELECT MAX(migration_id) AS id FROM effect_sql_migrations`;
    return row?.id ?? null;
  }).pipe(Effect.provide(SqliteClient.layer({ filename, readonly: true })));

/** The quests a store file holds, read without migrating it. */
const questIdsOf = (filename: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql<{ id: string }>`SELECT id FROM missions`;
    return rows.map((row) => row.id);
  }).pipe(Effect.provide(SqliteClient.layer({ filename, readonly: true })));

const backupsOf = (folder: string) => {
  const backups = join(folder, "backups");
  return existsSync(backups) ? readdirSync(backups).sort() : [];
};

describe("opening a store", () => {
  it.effect("makes no back-up of a new store", () => {
    const folder = temporary("outlore-protect-");
    return Effect.gen(function* () {
      yield* SqlClient.SqlClient;
      expect(backupsOf(folder)).toEqual([]);
    }).pipe(Effect.provide(storeLayer(join(folder, "outlore.sqlite"))));
  });

  it.effect("makes no back-up of a store that is up to date", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* Effect.scoped(
        Effect.gen(function* () {
          yield* SqlClient.SqlClient;
        }).pipe(Effect.provide(storeLayer(filename))),
      );
      yield* Effect.gen(function* () {
        yield* SqlClient.SqlClient;
        expect(backupsOf(folder)).toEqual([]);
      }).pipe(Effect.provide(storeLayer(filename)));
    });
  });

  it.effect("backs a store with pending migrations up under the version it has, readable as it was", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* leaveStoreAt(filename, "0065_chronicler_channels");
      const migrated = yield* Effect.gen(function* () {
        return yield* appliedOf(filename);
      }).pipe(Effect.provide(storeLayer(filename)), Effect.scoped);
      expect(migrated).toBe(newest);
      expect(backupsOf(folder)).toEqual(["outlore-schema-0065.sqlite"]);
      const backup = join(folder, "backups", "outlore-schema-0065.sqlite");
      expect(yield* appliedOf(backup)).toBe(65);
      expect(yield* questIdsOf(backup)).toEqual(["kept"]);
    });
  });

  it.effect("keeps only the latest few back-ups", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* leaveStoreAt(filename, "0065_chronicler_channels");
      mkdirSync(join(folder, "backups"));
      for (const version of ["0010", "0011", "0012", "0013"])
        writeFileSync(join(folder, "backups", `outlore-schema-${version}.sqlite`), "");
      yield* Effect.gen(function* () {
        yield* SqlClient.SqlClient;
      }).pipe(Effect.provide(storeLayer(filename)), Effect.scoped);
      expect(backupsOf(folder)).toEqual([
        "outlore-schema-0012.sqlite",
        "outlore-schema-0013.sqlite",
        "outlore-schema-0065.sqlite",
      ]);
    });
  });

  for (const { beside, kept } of [
    { beside: ["0080", "0081", "0082"], kept: ["0065", "0081", "0082"] },
    { beside: ["0010", "0070", "0080", "0081"], kept: ["0065", "0080", "0081"] },
    { beside: ["0065", "0080", "0081", "0082"], kept: ["0065", "0081", "0082"] },
  ]) {
    it.effect(`keeps the back-up of a store restored beside back-ups of versions ${beside.join(", ")}`, () => {
      const folder = temporary("outlore-protect-");
      const filename = join(folder, "outlore.sqlite");
      return Effect.gen(function* () {
        yield* leaveStoreAt(filename, "0065_chronicler_channels");
        mkdirSync(join(folder, "backups"));
        for (const version of beside) writeFileSync(join(folder, "backups", `outlore-schema-${version}.sqlite`), "");
        yield* Effect.gen(function* () {
          yield* SqlClient.SqlClient;
        }).pipe(Effect.provide(storeLayer(filename)), Effect.scoped);
        expect(backupsOf(folder)).toEqual(kept.map((version) => `outlore-schema-${version}.sqlite`));
        const backup = join(folder, "backups", "outlore-schema-0065.sqlite");
        expect(yield* appliedOf(backup)).toBe(65);
        expect(yield* questIdsOf(backup)).toEqual(["kept"]);
      });
    });
  }

  it.effect("leaves the back-up made before alone when the store was migrated before its own copy was taken", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* Effect.gen(function* () {
        yield* SqlClient.SqlClient;
      }).pipe(Effect.provide(storeLayer(filename)), Effect.scoped);
      mkdirSync(join(folder, "backups"));
      const earlier = join(folder, "backups", "outlore-schema-0065.sqlite");
      writeFileSync(earlier, "made before the upgrade");
      // As a second process does that read version 65 just before the first one migrated the store.
      yield* backUpStore(filename, newest).pipe(Effect.provide(SqliteClient.layer({ filename })));
      expect(backupsOf(folder)).toEqual(["outlore-schema-0065.sqlite"]);
      expect(readFileSync(earlier, "utf8")).toBe("made before the upgrade");
    });
  });

  it.effect("refuses a copy a newer release migrated since the store's version was read", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* leaveStoreAt(filename, "0065_chronicler_channels");
      yield* Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`INSERT INTO effect_sql_migrations (migration_id, name) VALUES (${newest + 2}, 'from_the_future')`;
      }).pipe(Effect.provide(SqliteClient.layer({ filename })));
      const failure = yield* backUpStore(filename, newest).pipe(
        Effect.provide(SqliteClient.layer({ filename })),
        Effect.flip,
      );
      expect(String(failure.message)).toContain(`migration ${newest + 2}`);
      expect(backupsOf(folder)).toEqual([]);
    });
  });

  it.live("removes a part-written copy a stopped process left, and leaves one being written", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* leaveStoreAt(filename, "0065_chronicler_channels");
      mkdirSync(join(folder, "backups"));
      const abandoned = join(folder, "backups", "outlore-abandoned.partial");
      writeFileSync(abandoned, "");
      utimesSync(abandoned, new Date(0), new Date(0));
      writeFileSync(join(folder, "backups", "outlore-writing.partial"), "");
      yield* backUpStore(filename, newest).pipe(Effect.provide(SqliteClient.layer({ filename })));
      expect(backupsOf(folder)).toEqual(["outlore-schema-0065.sqlite", "outlore-writing.partial"]);
    });
  });

  it.effect("refuses a store a newer release migrated while this one was migrating it", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* leaveStoreAt(filename, "0065_chronicler_channels");
      // Stands in for another, newer release that records its migration after the checks before migrating passed.
      const loader = SqliteMigrator.fromRecord(migrations).pipe(
        Effect.tap(() =>
          Effect.gen(function* () {
            const sql = yield* SqlClient.SqlClient;
            yield* sql`INSERT INTO effect_sql_migrations (migration_id, name) VALUES (${newest + 2}, 'from_the_future')`;
          }).pipe(Effect.orDie),
        ),
      );
      const failure = yield* migrateStore(filename, Object.keys(migrations), loader).pipe(
        Effect.provide(SqliteClient.layer({ filename })),
        Effect.flip,
      );
      expect(String(failure.message)).toContain(`migration ${newest + 2}`);
      expect(String(failure.message)).toContain("Update Outlore");
    });
  });

  it.effect("refuses a store newer than the release, naming both numbers and leaving it untouched", () => {
    const folder = temporary("outlore-protect-");
    const filename = join(folder, "outlore.sqlite");
    return Effect.gen(function* () {
      yield* leaveStoreAt(filename, "0065_chronicler_channels");
      yield* Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`INSERT INTO effect_sql_migrations (migration_id, name) VALUES (${newest + 2}, 'from_the_future')`;
      }).pipe(Effect.provide(SqliteClient.layer({ filename })));
      const failure = yield* Effect.gen(function* () {
        yield* SqlClient.SqlClient;
      }).pipe(Effect.provide(storeLayer(filename)), Effect.scoped, Effect.flip);
      expect(String(failure.message)).toContain(`migration ${newest + 2}`);
      expect(String(failure.message)).toContain(`migration ${newest}`);
      expect(String(failure.message)).toContain("Update Outlore");
      expect(yield* appliedOf(filename)).toBe(newest + 2);
      expect(backupsOf(folder)).toEqual([]);
    });
  });
});
