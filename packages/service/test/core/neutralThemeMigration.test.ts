import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { migrations } from "../../src/core/store.ts";

// Migration 0090_neutral_theme: a Realm on a theme that was a default takes Neutral (CHG-1090).

const migrateUntil = (last: string) =>
  SqliteMigrator.run({
    loader: SqliteMigrator.fromRecord(Object.fromEntries(Object.entries(migrations).filter(([id]) => id <= last))),
  });

const temporaryDirectory = Effect.acquireRelease(
  Effect.sync(() => mkdtempSync(join(tmpdir(), "outlore-store-"))),
  (directory) => Effect.sync(() => rmSync(directory, { force: true, recursive: true })),
);

const inTemporaryStore = <A, E>(effect: Effect.Effect<A, E, SqlClient.SqlClient>) =>
  Effect.gen(function* () {
    const directory = yield* temporaryDirectory;
    return yield* effect.pipe(Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })));
  }).pipe(Effect.scoped);

const classic = (name: string) => `{"_tag":"Classic","name":"${name}"}`;

describe("moving Realms to the Neutral theme (0090)", () => {
  it.effect("takes a Realm off Iskios or One, and leaves any other theme and damaged text as they were", () =>
    inTemporaryStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0089_realm_gallery");
        const stored = [classic("One"), classic("TokyoNight"), classic("Outlore"), "not json"];
        for (const [index, theme] of stored.entries()) {
          yield* sql`INSERT INTO realms (
            id, name, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
          ) VALUES (${`realm-${index}`}, ${`Realm ${index}`}, ${theme}, 'System', ${index + 1}, NULL, NULL, NULL, 2)`;
        }

        yield* migrateUntil("0090_neutral_theme");

        const rows = yield* sql<{ themeJson: string }>`SELECT theme_json AS themeJson FROM realms ORDER BY position`;
        expect(rows.map((row) => row.themeJson)).toEqual([
          // The seeded Iskios Realm.
          classic("Neutral"),
          classic("Neutral"),
          classic("TokyoNight"),
          classic("Outlore"),
          "not json",
        ]);
      }),
    ),
  );
});
