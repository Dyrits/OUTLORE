import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { SqliteMigrator } from "@effect/sql-sqlite-node";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { errorMessageOf } from "./errors.ts";

// What stands between a store and a release that cannot read it: a back-up before a migration changes it, and a refusal when the store is newer than the release (2026-12-02: a development run applied migrations 84 and 85 to the installed app's store, and the installed release then failed on it).

/** How many back-ups stay beside the store: the one just made, and those of the latest schema versions. */
const keptBackupCount = 3;

/** The table the migrator records every applied migration in. */
const migrationsTable = "effect_sql_migrations";

/** The number a migration's key starts with, such as 85 for `0085_realms`. */
const numberOfMigration = (key: string) => Number.parseInt(key, 10);

/** Where the back-up of a store at a schema version goes: its own folder beside the store, the version in the name. */
const backupPathOf = (filename: string, version: number) =>
  join(
    dirname(filename),
    "backups",
    `${basename(filename, ".sqlite")}-schema-${String(version).padStart(4, "0")}.sqlite`,
  );

/**
 * Removes the oldest back-ups beside the store, keeping the one just made and the latest few others; the version in a name sorts them.
 * The one just made is never counted among the oldest: a restored store can have a lower version than back-ups left beside it, and its copy is the only one of what is about to be migrated.
 */
const pruneBackups = (filename: string, made: string) =>
  Effect.sync(() => {
    const folder = dirname(made);
    const prefix = `${basename(filename, ".sqlite")}-schema-`;
    const others = readdirSync(folder)
      .filter((name) => name.startsWith(prefix) && /^\d{4}\.sqlite$/.test(name.slice(prefix.length)))
      .filter((name) => name !== basename(made))
      .sort();
    for (const name of others.slice(0, Math.max(0, others.length - (keptBackupCount - 1)))) {
      rmSync(join(folder, name), { force: true });
    }
  });

/** Copies the store, WAL included, to its back-up for a schema version, replacing an earlier back-up of that version only once the new copy is whole. */
const backUpStore = Effect.fnUntraced(function* (filename: string, version: number) {
  const sql = yield* SqlClient.SqlClient;
  const target = backupPathOf(filename, version);
  const partial = `${target}.partial`;
  yield* Effect.sync(() => {
    mkdirSync(dirname(target), { recursive: true });
    rmSync(partial, { force: true });
  });
  // VACUUM INTO writes a consistent copy of the whole database, whatever the journal holds.
  yield* sql`VACUUM INTO ${partial}`;
  yield* Effect.sync(() => renameSync(partial, target));
  yield* pruneBackups(filename, target);
});

/**
 * Runs before the migrator on an existing store: refuses one whose latest migration is newer than the newest this release knows,
 * and backs one with pending migrations up under the schema version it has. A new store, and one already up to date, are left alone.
 */
export const protectStore = Effect.fn("protectStore")(function* (filename: string, knownKeys: ReadonlyArray<string>) {
  const sql = yield* SqlClient.SqlClient;
  const [table] = yield* sql<{
    count: number;
  }>`SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name = ${migrationsTable}`;
  if ((table?.count ?? 0) === 0) return;
  const [latest] = yield* sql<{ id: number | null }>`SELECT MAX(migration_id) AS id FROM ${sql(migrationsTable)}`;
  const applied = latest?.id ?? null;
  if (applied === null) return;
  const newest = Math.max(...knownKeys.map(numberOfMigration));
  if (applied > newest) {
    return yield* new SqliteMigrator.MigrationError({
      kind: "BadState",
      message: `This data folder was last opened by a newer Outlore: its store is at migration ${applied}, and this release knows up to migration ${newest}. Update Outlore, or open a copy of an older store. Nothing was changed.`,
    });
  }
  if (applied < newest) {
    const failed = (reason: unknown) =>
      Effect.fail(
        new SqliteMigrator.MigrationError({
          kind: "Failed",
          message: `The store could not be backed up before migrating it (${errorMessageOf(reason)}), so it was not migrated.`,
        }),
      );
    yield* backUpStore(filename, applied).pipe(Effect.catch(failed), Effect.catchDefect(failed));
  }
});
