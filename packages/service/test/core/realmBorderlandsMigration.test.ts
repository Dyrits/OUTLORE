import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { migrations } from "../../src/core/store.ts";
import { borderlandsChannelOf } from "../../src/work/channels.ts";
import { readGuildmaster } from "../../src/work/guildmasterPlace.ts";
import { readRitualPreflight, readRitualRealm } from "../../src/work/guildmasterPreflight.ts";
import { repairBorderlandsOrigins } from "../../src/work/questOrigins.ts";
import { RecordedWakes } from "../../src/work/recordedWakes.ts";
import { withService } from "../fixtures/service.ts";

// Migration 0086 and startup origin repair: each Realm gets its own Borderlands conversation (ADR 0032).

const directories: Array<string> = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const migrateUntil = (last: string) =>
  SqliteMigrator.run({
    loader: SqliteMigrator.fromRecord(Object.fromEntries(Object.entries(migrations).filter(([id]) => id <= last))),
  });

describe("migrating the Borderlands channel per Realm (0086)", () => {
  it.effect(
    "moves the existing Borderlands channel to its Realm key and repairs other Realms' quest origins idempotently",
    () => {
      const directory = mkdtempSync(join(tmpdir(), "outlore-store-"));
      directories.push(directory);
      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* migrateUntil("0085_realms");
        const proId = RealmId.make("pro-realm");
        yield* sql`INSERT INTO realms (
          id, name, crest_hue, crest_emblem, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
        ) VALUES (${proId}, 'Pro', 210, 'shield', '{"_tag":"Classic","name":"Iskios"}', 'System', 1, NULL, NULL, NULL, 2)`;
        // Legacy shared Borderlands channel filed under Iskios.
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, is_guildmaster, chronicler_channel, realm_id)
          VALUES ('gm-b', 't-gm-b', 'Chronicler', 1, 1, 1, 'borderlands', ${defaultRealmId})`;
        yield* sql`INSERT INTO threads (id, mission_id, state) VALUES ('t-gm-b', 'gm-b', 'Resting')`;
        // Origin messages for one Iskios quest and one Pro quest, both initially in the shared Borderlands channel.
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('orig-iskios', 'gm-b', 't-gm-b', 'user', 'Iskios task', 1, 10, 1)`;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('orig-pro', 'gm-b', 't-gm-b', 'user', 'Pro task', 2, 20, 1)`;
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id)
          VALUES ('q-iskios', 't-q-iskios', 'Iskios quest', 10, 10, ${defaultRealmId})`;
        yield* sql`INSERT INTO threads (id, mission_id, state, anchor_message_id)
          VALUES ('t-q-iskios', 'q-iskios', 'Resting', 'orig-iskios')`;
        yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id)
          VALUES ('q-pro', 't-q-pro', 'Pro quest', 20, 20, ${proId})`;
        yield* sql`INSERT INTO threads (id, mission_id, state, anchor_message_id)
          VALUES ('t-q-pro', 'q-pro', 'Resting', 'orig-pro')`;
        yield* sql`INSERT INTO intels (id, scope, realm_id, text, saved_at, updated_at)
          VALUES ('lore-1', 'Realm', ${proId}, 'Keep it crisp', 1, 1)`;

        const countsBefore = {
          lore: (yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM intels`)[0]?.count,
          messages: (yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM messages`)[0]?.count,
          ownerQuests: (yield* sql<{
            count: number;
          }>`SELECT COUNT(*) AS count FROM missions WHERE is_guildmaster = 0`)[0]?.count,
        };

        yield* migrateUntil("0086_realm_borderlands");
        expect(yield* sql`SELECT chronicler_channel AS channel FROM missions WHERE id = 'gm-b'`).toEqual([
          { channel: borderlandsChannelOf(defaultRealmId) },
        ]);

        // The repair runs at start-up, once every migration has run, so it reads Realms as the current store holds them.
        yield* SqliteMigrator.run({ loader: SqliteMigrator.fromRecord(migrations) });
        // Run the repair twice to prove it is safe to repeat.
        yield* repairBorderlandsOrigins();
        yield* repairBorderlandsOrigins();

        const [iskiosOrigin] = yield* sql<{ channel: string | null }>`
          SELECT m.chronicler_channel AS channel FROM messages msg
          JOIN missions m ON m.id = msg.mission_id WHERE msg.id = 'orig-iskios'`;
        const [proOrigin] = yield* sql<{ channel: string | null }>`
          SELECT m.chronicler_channel AS channel FROM messages msg
          JOIN missions m ON m.id = msg.mission_id WHERE msg.id = 'orig-pro'`;
        expect(iskiosOrigin?.channel).toBe(borderlandsChannelOf(defaultRealmId));
        expect(proOrigin?.channel).toBe(borderlandsChannelOf(proId));

        const countsAfter = {
          lore: (yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM intels`)[0]?.count,
          messages: (yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM messages`)[0]?.count,
          ownerQuests: (yield* sql<{
            count: number;
          }>`SELECT COUNT(*) AS count FROM missions WHERE is_guildmaster = 0`)[0]?.count,
        };
        expect(countsAfter).toEqual(countsBefore);
      }).pipe(
        Effect.provideService(RecordedWakes, new Set<string>()),
        Effect.provide(SqliteClient.layer({ filename: join(directory, "store.sqlite") })),
      );
    },
  );
});

describe("per-Realm Borderlands channels in the service", () => {
  it.live("gives each Realm its own Borderlands channel and prepares Rituals from each without refusal", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const proId = RealmId.make("pro-realm");
        yield* sql`INSERT INTO realms (
          id, name, crest_number, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
        ) VALUES (${proId}, 'Pro', 21, '{"_tag":"Classic","name":"Iskios"}', 'System', 1, NULL, NULL, NULL, 2)`;

        const iskiosBorderlands = (yield* readGuildmaster(null, defaultRealmId)).value;
        const proBorderlands = (yield* readGuildmaster(null, proId)).value;
        expect(proBorderlands.missionId).not.toBe(iskiosBorderlands.missionId);
        expect(proBorderlands.threadId).not.toBe(iskiosBorderlands.threadId);

        const iskiosRitual = yield* readRitualPreflight(iskiosBorderlands.threadId, {
          instruction: "Check daily",
          schedule: { _tag: "Daily", time: "09:00" },
          title: "Iskios digest",
        });
        expect(iskiosRitual._tag).toBe("Clear");
        if (iskiosRitual._tag === "Clear") {
          expect(yield* readRitualRealm(iskiosBorderlands.threadId, iskiosRitual)).toBe(defaultRealmId);
        }

        const proRitual = yield* readRitualPreflight(proBorderlands.threadId, {
          instruction: "Check daily",
          schedule: { _tag: "Daily", time: "09:00" },
          title: "Pro digest",
        });
        expect(proRitual._tag).toBe("Clear");
        if (proRitual._tag === "Clear") {
          expect(yield* readRitualRealm(proBorderlands.threadId, proRitual)).toBe(proId);
        }
      }),
    ),
  );

  it.live("repairs a misplaced Borderlands origin for an archived Realm without reopening it", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const archivedId = RealmId.make("archived-realm");
        yield* sql`INSERT INTO realms (
          id, name, crest_number, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
        ) VALUES (${archivedId}, 'Old Realm', 18, '{"_tag":"Classic","name":"Iskios"}', 'System', 2, NULL, NULL, 900, 2)`;

        const iskiosBorderlands = (yield* readGuildmaster(null, defaultRealmId)).value;
        yield* sql`INSERT INTO messages (id, mission_id, thread_id, sender_kind, text, sequence, sent_at, is_conversation_only)
          VALUES ('msg-archived-origin', ${iskiosBorderlands.missionId}, ${iskiosBorderlands.threadId}, 'user', 'Legacy prompt', 1, 500, 1)`;
        yield* sql`INSERT INTO missions (id, top_thread_id, title, is_title_by_user, created_at, last_activity_at, ending, realm_id)
          VALUES ('m-archived-quest', 't-archived-quest', 'Archived quest', 1, 500, 500, 'Archived', ${archivedId})`;
        yield* sql`INSERT INTO threads (id, mission_id, parent_id, state, harness, model, effort, title, anchor_message_id)
          VALUES ('t-archived-quest', 'm-archived-quest', NULL, 'Resting', 'claude', 'default', 'default', 'Archived quest', 'msg-archived-origin')`;

        yield* repairBorderlandsOrigins();

        const [anchor] = yield* sql<{ channel: string | null; ending: string | null; realmId: string }>`
          SELECT m.chronicler_channel AS channel, m.ending, m.realm_id AS realmId
          FROM messages msg JOIN missions m ON m.id = msg.mission_id WHERE msg.id = 'msg-archived-origin'`;
        expect(anchor).toEqual({
          channel: borderlandsChannelOf(archivedId),
          ending: "Archived",
          realmId: archivedId,
        });
        const [realm] = yield* sql<{ archivedAt: number | null }>`
          SELECT archived_at AS archivedAt FROM realms WHERE id = ${archivedId}`;
        expect(realm?.archivedAt).toBe(900);
      }),
    ),
  );
});
