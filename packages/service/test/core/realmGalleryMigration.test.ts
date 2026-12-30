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

// Migration 0089_realm_gallery: a Realm stores a Crest number and a ready-made theme (ADR 0035, CHG-0943).

const directories: Array<string> = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const migrateUntil = (last: string) =>
  SqliteMigrator.run({
    loader: SqliteMigrator.fromRecord(Object.fromEntries(Object.entries(migrations).filter(([id]) => id <= last))),
  });

const inTemporaryStore = <A, E>(effect: Effect.Effect<A, E, SqlClient.SqlClient>) => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
  directories.push(directory);
  return effect.pipe(Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })));
};

// What 0085 to 0088 could store: a drawn Crest and a Custom theme over a Classic base.
const customTheme =
  '{"_tag":"Custom","base":"Catppuccin","contrast":0.5,"gradient":{"angle":40,"stops":[{"hue":10,"position":0},{"hue":200,"position":1}],"type":"Linear"},"hue":210,"intensity":0.7,"texture":0.2}';

type RealmRow = { readonly crestNumber: number; readonly id: string; readonly themeJson: string };

const realmRows = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<RealmRow>`SELECT id, crest_number AS crestNumber, theme_json AS themeJson FROM realms ORDER BY position`;
});

const realmColumns = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const columns = yield* sql<{ name: string }>`SELECT name FROM pragma_table_info('realms')`;
  return columns.map((column) => column.name);
});

describe("migrating Realms to the Crest and theme galleries (0089)", () => {
  it.effect("gives every Realm Crest 6, drops the drawn Crest and turns a Custom theme into its base", () =>
    inTemporaryStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0088_forwards");
        yield* sql`INSERT INTO realms (
          id, name, crest_hue, crest_emblem, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
        ) VALUES ('custom', 'Custom one', 210, 'castle', ${customTheme}, 'Dark', 1, NULL, NULL, NULL, 2)`;
        yield* sql`INSERT INTO realms (
          id, name, crest_hue, crest_emblem, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
        ) VALUES ('classic', 'Classic one', 145, 'anchor', '{"_tag":"Classic","name":"TokyoNight"}', 'Light', 2, NULL, NULL, 50, 3)`;

        yield* migrateUntil("0089_realm_gallery");

        expect(yield* realmRows).toEqual([
          { crestNumber: 6, id: defaultRealmId, themeJson: '{"_tag":"Classic","name":"Iskios"}' },
          { crestNumber: 6, id: "custom", themeJson: '{"_tag":"Classic","name":"Catppuccin"}' },
          { crestNumber: 6, id: "classic", themeJson: '{"_tag":"Classic","name":"TokyoNight"}' },
        ]);
        const columns = yield* realmColumns;
        expect(columns).toContain("crest_number");
        expect(columns).not.toContain("crest_hue");
        expect(columns).not.toContain("crest_emblem");
        // The rest of a Realm is kept.
        expect(
          yield* sql`SELECT name, look, archived_at AS archivedAt FROM realms WHERE id IN ('custom', 'classic') ORDER BY position`,
        ).toEqual([
          { archivedAt: null, look: "Dark", name: "Custom one" },
          { archivedAt: 50, look: "Light", name: "Classic one" },
        ]);
      }),
    ),
  );

  it.effect("leaves a theme that is not stored JSON as it was", () =>
    inTemporaryStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0088_forwards");
        yield* sql`INSERT INTO realms (
          id, name, crest_hue, crest_emblem, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
        ) VALUES ('damaged', 'Damaged', 10, 'shield', 'not json', 'System', 1, NULL, NULL, NULL, 2)`;
        yield* migrateUntil("0089_realm_gallery");
        expect((yield* realmRows).find((row) => row.id === "damaged")?.themeJson).toBe("not json");
      }),
    ),
  );

  it.effect("seeds a new store's Iskios with Crest 6 and the Neutral theme", () =>
    inTemporaryStore(
      Effect.gen(function* () {
        yield* SqliteMigrator.run({ loader: SqliteMigrator.fromRecord(migrations) });
        expect(yield* realmRows).toEqual([
          { crestNumber: 6, id: defaultRealmId, themeJson: '{"_tag":"Classic","name":"Neutral"}' },
        ]);
      }),
    ),
  );

  it.effect("still seeds Iskios with the drawn Crest 0085 always wrote", () =>
    inTemporaryStore(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0085_realms");
        expect(yield* sql`SELECT crest_hue AS hue, crest_emblem AS emblem FROM realms`).toEqual([
          { emblem: "compass", hue: 38 },
        ]);
      }),
    ),
  );
});
