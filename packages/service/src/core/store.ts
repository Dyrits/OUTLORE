import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { Effect, Layer } from "effect";
import { channelStoreMigrations } from "./channelStoreMigrations.ts";
import { contextReadingsMigrations } from "./contextReadingsMigrations.ts";
import { earlyStoreMigrations } from "./earlyStoreMigrations.ts";
import { inactivityMissiveMigrations } from "./inactivityMissiveMigrations.ts";
import { lateStoreMigrations } from "./lateStoreMigrations.ts";
import { latestStoreMigrations } from "./latestStoreMigrations.ts";
import { midStoreMigrations } from "./midStoreMigrations.ts";
import { realmGalleryMigrations } from "./realmGalleryMigrations.ts";
import { realmStoreMigrations } from "./realmStoreMigrations.ts";
import { recentStoreMigrations } from "./recentStoreMigrations.ts";
import { protectStore } from "./storeProtection.ts";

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
};

/**
 * The service's one SQLite database, migrated before use: an existing store newer than this release is refused, and one
 * with migrations to apply is backed up first (storeProtection.ts).
 */
export const storeLayer = (filename: string) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      yield* protectStore(filename, Object.keys(migrations));
      yield* SqliteMigrator.run({ loader: SqliteMigrator.fromRecord(migrations) });
    }),
  ).pipe(Layer.provideMerge(SqliteClient.layer({ filename })));
