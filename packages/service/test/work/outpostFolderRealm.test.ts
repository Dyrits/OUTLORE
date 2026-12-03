import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { call } from "../fixtures/service.ts";
import { setUp } from "../fixtures/workspaces.ts";

// A folder holds one Outpost, which never moves between Realms (realm-workspaces, Quests and Outposts).

const makeRealm = (name: string) =>
  call({
    _tag: "CreateRealm",
    crest: { emblem: "shield", hue: 210 },
    look: "Dark",
    name,
    theme: { _tag: "Classic", name: "TokyoNight" },
  });

const visit = (path: string, realmId: RealmId) =>
  call({ _tag: "CreateOutpost", name: "app", path, realmId, shouldAnswerOutcome: true });

const archiveOnlyOutpost = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ id: string }>`SELECT id FROM workspaces`;
  if (row === undefined) return yield* Effect.die("No outpost to archive.");
  const workspaceId = row.id as never;
  const preview = yield* call({ _tag: "PreviewOutpostArchive", workspaceId });
  yield* call({ _tag: "ArchiveOutpost", movedQuestIds: [], snapshot: preview.snapshot, workspaceId });
});

describe("visiting a folder from a Realm", () => {
  it.live("refuses a folder whose Outpost is in another Realm and names both", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      yield* visit(join(home, "app"), defaultRealmId);
      const failure = yield* Effect.flip(visit(join(home, "app"), pro.id));
      expect(failure).toMatchObject({ kind: "InvalidInput" });
      expect(failure.message).toContain('the Outpost "app" of the Realm "Iskios"');
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses an archived Outpost's folder from another Realm instead of offering its recovery", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      yield* visit(join(home, "app"), defaultRealmId);
      yield* archiveOnlyOutpost;
      const failure = yield* Effect.flip(visit(join(home, "app"), pro.id));
      expect(failure.message).toContain('the archived Outpost "app" of the Realm "Iskios"');
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses the same folder from another Realm when no outcome is asked for", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const pro = yield* makeRealm("Pro");
      const path = join(home, "app");
      yield* visit(path, defaultRealmId);
      const failure = yield* Effect.flip(call({ _tag: "CreateOutpost", name: "app", path, realmId: pro.id }));
      expect(failure.message).toContain('the Outpost "app" of the Realm "Iskios"');
      yield* call({ _tag: "CreateOutpost", name: "app", path });
    }).pipe(Effect.provide(layer));
  });

  it.live("answers as before in the Realm that holds the folder's Outpost", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      yield* visit(join(home, "app"), defaultRealmId);
      expect(yield* visit(join(home, "app"), defaultRealmId)).toEqual({ _tag: "Created" });
      yield* archiveOnlyOutpost;
      expect(yield* visit(join(home, "app"), defaultRealmId)).toMatchObject({ _tag: "ArchivedMatch" });
    }).pipe(Effect.provide(layer));
  });
});
