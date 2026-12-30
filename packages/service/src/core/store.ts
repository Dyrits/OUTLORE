import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { Effect, Layer } from "effect";
import type { SqlClient } from "effect/sql";
import { channelStoreMigrations } from "./channelStoreMigrations.ts";
import { contextReadingsMigrations } from "./contextReadingsMigrations.ts";
import { earlyStoreMigrations } from "./earlyStoreMigrations.ts";
import { inactivityMissiveMigrations } from "./inactivityMissiveMigrations.ts";
import { lateStoreMigrations } from "./lateStoreMigrations.ts";
import { latestStoreMigrations } from "./latestStoreMigrations.ts";
import { midStoreMigrations } from "./midStoreMigrations.ts";
import { neutralThemeMigrations } from "./neutralThemeMigrations.ts";
import { realmGalleryMigrations } from "./realmGalleryMigrations.ts";
import { realmStoreMigrations } from "./realmStoreMigrations.ts";
import { recentStoreMigrations } from "./recentStoreMigrations.ts";
import { protectStore, refuseNewerStore } from "./storeProtection.ts";

/** Every schema change, in order; exported so a test can stop before one and check it on existing data. */
export const migrations = {
  ...earlyStoreMigrations,
  ...midStoreMigrations,
  ...lateStoreMigrations,
  ...recentStoreMigrations,
  ...latestStoreMigrations,
  ...inactivityMissiveMigrations,
  ...contextReadingsMigrations,
  ...realmStoreMigrations,
  ...channelStoreMigrations,
  ...realmGalleryMigrations,
  ...neutralThemeMigrations,
};

/**
 * Migrates an existing store with the given migrations: refused before when it is newer than this release, backed up
 * before when it has migrations to apply, and refused after when a newer release migrated it meanwhile.
 */
export const migrateStore = Effect.fnUntraced(function* (
  filename: string,
  knownKeys: ReadonlyArray<string>,
  loader: SqliteMigrator.Loader<SqlClient.SqlClient>,
) {
  yield* protectStore(filename, knownKeys);
  yield* SqliteMigrator.run({ loader });
  // Another release opening the same folder may have migrated the store after the checks above: the migrator then
  // applies nothing and succeeds, so the store is read again. A migration made after start-up stays unguarded.
  yield* refuseNewerStore(knownKeys);
});

/**
 * The service's one SQLite database, migrated before use: an existing store newer than this release is refused, and one
 * with migrations to apply is backed up first (storeProtection.ts).
 */
export const storeLayer = (filename: string) =>
  Layer.effectDiscard(migrateStore(filename, Object.keys(migrations), SqliteMigrator.fromRecord(migrations))).pipe(
    Layer.provideMerge(SqliteClient.layer({ filename })),
  );
