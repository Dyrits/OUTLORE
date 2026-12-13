import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { createRealmRequestOf } from "../fixtures/realms.ts";
import { call, codexBackup, withService } from "../fixtures/service.ts";

const firstStack = {
  accountId: null,
  backups: [codexBackup],
  effort: "high",
  harness: "claude",
  model: "claude-opus-5-5",
} as const;

const secondStack = {
  accountId: null,
  backups: [],
  effort: "medium",
  harness: "codex",
  model: "gpt-6.1-terra",
} as const;

describe("validating a Realm's Companion presets", () => {
  it.live("refuses the reserved name Default when updating a Realm's presets", () =>
    withService(
      Effect.gen(function* () {
        const realm = yield* call(createRealmRequestOf("Pro"));
        const reserved = yield* Effect.flip(
          call({
            _tag: "UpdateRealm",
            presets: { custom: [{ name: "Default", stack: firstStack }], tierNames: {} },
            realmId: realm.id,
          }),
        );
        expect(reserved.message).toBe("Default is reserved. Choose another name.");
      }),
    ),
  );

  it.live("refuses duplicate custom preset names when updating a Realm's presets", () =>
    withService(
      Effect.gen(function* () {
        const realm = yield* call(createRealmRequestOf("Pro"));
        const duplicate = yield* Effect.flip(
          call({
            _tag: "UpdateRealm",
            presets: {
              custom: [
                { name: "Review", stack: firstStack },
                { name: "review", stack: secondStack },
              ],
              tierNames: {},
            },
            realmId: realm.id,
          }),
        );
        expect(duplicate.message).toBe("That preset name is already in use. Choose another name.");
      }),
    ),
  );

  it.live("clears presets when updated with null and allows unrelated updates on legacy invalid presets", () =>
    withService(
      Effect.gen(function* () {
        const realm = yield* call(createRealmRequestOf("Pro"));
        const sql = yield* SqlClient.SqlClient;
        const legacy = JSON.stringify({ custom: [{ name: "Default", stack: firstStack }], tierNames: {} });
        yield* sql`UPDATE realms SET presets_json = ${legacy} WHERE id = ${realm.id}`;
        const renamed = yield* call({ _tag: "UpdateRealm", name: "Studio", realmId: realm.id });
        expect(renamed.name).toBe("Studio");
        const cleared = yield* call({ _tag: "UpdateRealm", presets: null, realmId: realm.id });
        expect(cleared.presets).toBeNull();
      }),
    ),
  );
});
