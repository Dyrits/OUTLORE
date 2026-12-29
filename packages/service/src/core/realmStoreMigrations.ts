import { defaultRealmId, defaultRealmLook, defaultRealmName } from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";

// The drawn Crest Iskios was seeded with before Crests came from the owner's set (ADR 0035); 0089 drops both columns.
// Kept as literals so this migration writes exactly what it always wrote.
const seededCrestHue = 38;
const seededCrestEmblem = "compass";
// The theme Iskios was seeded with; 0090 moves it to the theme a new Realm starts with now.
const seededTheme = { _tag: "Classic", name: "Iskios" };

/** Schema migrations for top-level Realm workspaces, host-side Pins, and Realm scopes (ADR 0030, Batch 2). */
export const realmStoreMigrations = {
  "0085_realms": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const now = yield* Clock.currentTimeMillis;
    // A column default cannot be a bound parameter, so the default Realm's id is written into the statement as a quoted literal.
    const defaultRealmDefault = sql.literal(`'${defaultRealmId}'`);
    yield* sql`CREATE TABLE realms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      crest_hue REAL NOT NULL,
      crest_emblem TEXT NOT NULL,
      theme_json TEXT NOT NULL,
      look TEXT NOT NULL,
      position INTEGER NOT NULL,
      default_companion_json TEXT,
      presets_json TEXT,
      archived_at INTEGER,
      created_at INTEGER NOT NULL
    )`;
    yield* sql`CREATE UNIQUE INDEX realms_active_name ON realms (LOWER(name)) WHERE archived_at IS NULL`;
    yield* sql`INSERT INTO realms (
      id, name, crest_hue, crest_emblem, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
    ) VALUES (
      ${defaultRealmId},
      ${defaultRealmName},
      ${seededCrestHue},
      ${seededCrestEmblem},
      ${JSON.stringify(seededTheme)},
      ${defaultRealmLook},
      0,
      NULL,
      NULL,
      NULL,
      ${now}
    )`;
    yield* sql`ALTER TABLE workspaces ADD COLUMN realm_id TEXT NOT NULL DEFAULT ${defaultRealmDefault}`;
    yield* sql`ALTER TABLE workspaces ADD COLUMN pinned_at INTEGER`;
    yield* sql`CREATE INDEX workspaces_realm ON workspaces (realm_id)`;
    yield* sql`ALTER TABLE missions ADD COLUMN realm_id TEXT NOT NULL DEFAULT ${defaultRealmDefault}`;
    yield* sql`ALTER TABLE missions ADD COLUMN pinned_at INTEGER`;
    yield* sql`CREATE INDEX missions_realm ON missions (realm_id)`;
    yield* sql`CREATE TABLE realm_archived_outposts (
      realm_id TEXT NOT NULL REFERENCES realms(id) ON DELETE CASCADE,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      PRIMARY KEY (realm_id, workspace_id)
    )`;
    yield* sql`CREATE TABLE realm_archived_quests (
      realm_id TEXT NOT NULL REFERENCES realms(id) ON DELETE CASCADE,
      mission_id TEXT NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
      previous_ending TEXT,
      PRIMARY KEY (realm_id, mission_id)
    )`;
    yield* sql`ALTER TABLE intels ADD COLUMN realm_id TEXT`;
    yield* sql`CREATE INDEX intels_realm ON intels (realm_id)`;
    yield* sql`ALTER TABLE intel_changes ADD COLUMN scope_realm_id TEXT`;
    yield* sql`ALTER TABLE intel_changes ADD COLUMN previous_realm_id TEXT`;
    yield* sql`ALTER TABLE connector_choices ADD COLUMN realm_id TEXT REFERENCES realms(id) ON DELETE CASCADE`;
    // Each Realm has its own Borderlands (connectors specification): the host-wide Borderlands choices move to the default Realm.
    yield* sql`UPDATE connector_choices SET realm_id = ${defaultRealmId} WHERE kind = 'Borderlands'`;
    yield* sql`DROP INDEX IF EXISTS connector_choices_borderlands`;
    yield* sql`CREATE UNIQUE INDEX connector_choices_borderlands ON connector_choices (connector_id, realm_id) WHERE kind = 'Borderlands'`;
    yield* sql`CREATE UNIQUE INDEX connector_choices_realm ON connector_choices (connector_id, realm_id) WHERE kind = 'Realm'`;
  }),
};
