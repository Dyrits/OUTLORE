import { Effect } from "effect";
import { SqlClient } from "effect/sql";

/**
 * Schema migration for the Neutral theme (CHG-1090): a Realm still on a theme that was a default, Iskios (the seeded and
 * new Realm's) or One (a device's), takes Neutral; a Realm on any other theme keeps it. Never edit it once it has run on
 * a kept store.
 */
export const neutralThemeMigrations = {
  "0090_neutral_theme": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    // The names are literals, not read from the contracts, so the migration always writes what it wrote the first time.
    yield* sql`UPDATE realms
      SET theme_json = json_object('_tag', 'Classic', 'name', 'Neutral')
      WHERE json_valid(theme_json)
        AND json_extract(theme_json, '$._tag') = 'Classic'
        AND json_extract(theme_json, '$.name') IN ('Iskios', 'One')`;
  }),
};
