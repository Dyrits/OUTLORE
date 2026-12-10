import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { SqliteMigrator } from "@effect/sql-sqlite-node";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { errorMessageOf } from "./errors.ts";

// What stands between a store and a release that cannot read it: a back-up before a migration changes it, and a refusal when the store is newer than the release (2026-12-02: a development run applied migrations 84 and 85 to the installed app's store, and the installed release then failed on it).

/** How many back-ups stay beside the store: the one just made, and those of the latest schema versions. */
const keptBackupCount = 3;

/** How old a part-written copy is before it counts as left by a process that was stopped, and not as one being written. */
const abandonedAfterMs = 24 * 60 * 60 * 1000;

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

/** Removes the part-written copies stopped processes left, which no back-up's pruning counts. */
const removeAbandonedCopies = (folder: string, now: number) =>
  Effect.sync(() => {
    for (const name of readdirSync(folder).filter((candidate) => candidate.endsWith(".partial"))) {
      const path = join(folder, name);
      const written = statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? now;
      if (now - written > abandonedAfterMs) rmSync(path, { force: true });
    }
  });

/** The refusal of a store a newer release has migrated, naming both numbers. */
const newerStoreRefusalOf = (applied: number, newest: number) =>
  new SqliteMigrator.MigrationError({
    kind: "BadState",
    message: `This data folder was last opened by a newer Outlore: its store is at migration ${applied}, and this release knows up to migration ${newest}. Update Outlore, or open a copy of an older store. Nothing was changed.`,
  });

/** The latest migration the migrator's table records, null for none; an attached database's name goes before the table's. */
const latestMigrationOf = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient;
  const [latest] = yield* sql<{ id: number | null }>`SELECT MAX(migration_id) AS id FROM ${sql(table)}`;
  return latest?.id ?? null;
});

/** The latest migration a copy of the store records, read from the copy itself. */
const latestMigrationOfCopy = Effect.fnUntraced(function* (copy: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ATTACH DATABASE ${copy} AS copied`;
  return yield* latestMigrationOf(`copied.${migrationsTable}`).pipe(
    Effect.ensuring(Effect.orDie(sql`DETACH DATABASE copied`)),
  );
});

/**
 * Copies the store, WAL included, to a back-up named by the schema version the copy holds, replacing an earlier back-up of that version only once the new copy is whole.
 * Another process may have migrated the store since its version was read: a copy that already holds the newest version is discarded and never takes the place of one made before, and a newer one is refused.
 */
export const backUpStore = Effect.fnUntraced(function* (filename: string, newest: number) {
  const sql = yield* SqlClient.SqlClient;
  const folder = join(dirname(filename), "backups");
  // A name of its own, so another process backing the same store up neither removes this copy nor publishes it half written.
  const partial = join(folder, `${basename(filename, ".sqlite")}-${randomUUID()}.partial`);
  yield* Effect.sync(() => mkdirSync(folder, { recursive: true }));
  yield* removeAbandonedCopies(folder, yield* Clock.currentTimeMillis);
  yield* Effect.gen(function* () {
    // VACUUM INTO writes a consistent copy of the whole database, whatever the journal holds.
    yield* sql`VACUUM INTO ${partial}`;
    const version = yield* latestMigrationOfCopy(partial);
    if (version !== null && version > newest) return yield* newerStoreRefusalOf(version, newest);
    if (version === null || version === newest) return;
    const target = backupPathOf(filename, version);
    yield* Effect.sync(() => renameSync(partial, target));
    yield* pruneBackups(filename, target);
  }).pipe(Effect.ensuring(Effect.sync(() => rmSync(partial, { force: true }))));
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
  const applied = yield* latestMigrationOf(migrationsTable);
  if (applied === null) return;
  const newest = Math.max(...knownKeys.map(numberOfMigration));
  if (applied > newest) return yield* newerStoreRefusalOf(applied, newest);
  if (applied < newest) {
    const failed = (reason: unknown) =>
      Effect.fail(
        new SqliteMigrator.MigrationError({
          kind: "Failed",
          message: `The store could not be backed up before migrating it (${errorMessageOf(reason)}), so it was not migrated.`,
        }),
      );
    yield* backUpStore(filename, newest).pipe(
      Effect.catch((reason) =>
        reason instanceof SqliteMigrator.MigrationError && reason.kind === "BadState"
          ? Effect.fail(reason)
          : failed(reason),
      ),
      Effect.catchDefect(failed),
    );
  }
});

/** Refuses a store whose latest migration is newer than the newest this release knows; a new store passes. */
export const refuseNewerStore = Effect.fnUntraced(function* (knownKeys: ReadonlyArray<string>) {
  const applied = yield* latestMigrationOf(migrationsTable);
  const newest = Math.max(...knownKeys.map(numberOfMigration));
  if (applied !== null && applied > newest) return yield* newerStoreRefusalOf(applied, newest);
});
