import { Effect } from "effect";
import { SqlClient } from "effect/sql";

/** Schema migration giving each Realm its own Borderlands channel key (ADR 0032, Batch 2). */
export const channelStoreMigrations = {
  "0086_realm_borderlands": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`UPDATE missions SET chronicler_channel = 'borderlands:' || realm_id WHERE chronicler_channel = 'borderlands'`;
  }),
};
