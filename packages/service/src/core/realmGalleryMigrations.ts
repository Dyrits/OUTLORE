import { Effect } from "effect";
import { SqlClient } from "effect/sql";

/**
 * Schema migration for the Crest and theme galleries (ADR 0035, realm-workspaces batch 4): a Realm stores the number of
 * a Crest of the owner's set and the name of a ready-made theme. Never edit it once it has run on a kept store.
 */
export const realmGalleryMigrations = {
  "0089_realm_gallery": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    // Crest 6 is the seeded Iskios's. Written here as a literal, not read from the contracts, so the migration always
    // writes what it wrote the first time. No drawn Crest is carried over (CHG-0943).
    yield* sql`ALTER TABLE realms ADD COLUMN crest_number INTEGER NOT NULL DEFAULT 6`;
    yield* sql`ALTER TABLE realms DROP COLUMN crest_hue`;
    yield* sql`ALTER TABLE realms DROP COLUMN crest_emblem`;
    // A Custom theme shows its base: the hue, contrast, intensity, texture and gradient it held are discarded.
    yield* sql`UPDATE realms
      SET theme_json = json_object('_tag', 'Classic', 'name', json_extract(theme_json, '$.base'))
      WHERE json_valid(theme_json)
        AND json_extract(theme_json, '$._tag') = 'Custom'
        AND json_type(theme_json, '$.base') = 'text'`;
  }),
};
