import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { writeChoice } from "../../src/connectors/connectorStore.ts";
import { recoverThreadStates } from "../../src/work/lifecycle.ts";
import { listArchivedRealms } from "../../src/work/realms.ts";
import { countRows, eraseArchivedRealm, makeOutpost, makeQuest, makeRealm, startWork } from "../fixtures/realms.ts";
import { call, send, settle, withService } from "../fixtures/service.ts";

/** Seeds one Realm with an Outpost quest holding messages, a quest at work, a Ritual, lore, a Companion quest, a Chronicler channel and a connector choice. */
const seedFullRealm = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const pro = yield* makeRealm("Pro");
  const outpostId = yield* makeOutpost(pro.id, "api");
  const inOutpost = yield* makeQuest(pro.id, outpostId);
  yield* send(inOutpost.threadId, "A saved conversation");
  yield* settle(inOutpost.missionId, (detail) => detail.thread.state === "Resting" && detail.messages.length === 2);
  const working = yield* makeQuest(pro.id, null);
  yield* startWork(working);
  const ritual = yield* call({
    _tag: "CreateRitual",
    fallbacks: [],
    instruction: "runner",
    primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
    requestId: crypto.randomUUID(),
    schedule: { _tag: "Hourly", hours: 1 },
    title: "Digest",
    workspacePath: null,
  });
  yield* sql`UPDATE missions SET realm_id = ${pro.id} WHERE id = ${ritual.missionId}`;
  yield* sql`INSERT INTO intels (id, scope, realm_id, text, saved_at, updated_at) VALUES ('realm-lore', 'Realm', ${pro.id}, 'Use strict types', 1, 1)`;
  yield* sql`INSERT INTO intels (id, scope, workspace_id, text, saved_at, updated_at) VALUES ('outpost-lore', 'Workspace', ${outpostId}, 'Run the linter', 1, 1)`;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, realm_id, is_companion) VALUES ('companion-quest', 'companion-thread', 'Companion', 1, 1, ${pro.id}, 1)`;
  yield* sql`INSERT INTO threads (id, mission_id, state, title) VALUES ('companion-thread', 'companion-quest', 'Resting', 'Companion')`;
  yield* sql`INSERT INTO connectors (id, installed_at) VALUES ('github', 1)`;
  yield* writeChoice("github", { _tag: "Realm", realmId: pro.id }, "Off");
  return { outpostId, pro };
});

describe("erasing a Realm", () => {
  it.live("refuses a Realm that is not archived", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const failure = yield* call({ _tag: "EraseRealm", archivedAt: 1, realmId: pro.id }).pipe(Effect.flip);
        expect(failure.message).toContain("archived");
      }),
    ),
  );

  it.live("leaves no row of the Realm in any table, and nothing returns after startup recovery", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { outpostId, pro } = yield* seedFullRealm;
        const missions = yield* sql<{
          id: string;
        }>`SELECT id FROM missions WHERE realm_id = ${pro.id} OR chronicler_channel = ${outpostId}`;
        const missionIds = missions.map((row) => row.id);
        const threadsBefore = yield* sql<{
          id: string;
        }>`SELECT id FROM threads WHERE mission_id IN ${sql.in(missionIds)} OR workspace_id = ${outpostId}`;
        const threadIds = threadsBefore.map((row) => row.id);
        expect(threadIds.length).toBeGreaterThan(0);
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        yield* eraseArchivedRealm(pro.id);
        yield* recoverThreadStates;
        const remaining = yield* Effect.all({
          archived: listArchivedRealms,
          choices: sql`SELECT * FROM connector_choices WHERE realm_id = ${pro.id}`,
          intels: countRows("intels", `realm_id = '${pro.id}' OR workspace_id = '${outpostId}'`),
          messages: sql`SELECT * FROM messages WHERE thread_id IN ${sql.in(threadIds)}`,
          missions: countRows("missions", `realm_id = '${pro.id}' OR chronicler_channel = '${outpostId}'`),
          rituals: sql`SELECT * FROM rituals WHERE mission_id IN ${sql.in(missionIds)}`,
          threads: sql`SELECT * FROM threads WHERE mission_id IN ${sql.in(missionIds)} OR workspace_id = ${outpostId}`,
          turns: sql`SELECT * FROM turns WHERE thread_id NOT IN (SELECT id FROM threads)`,
          workspaces: countRows("workspaces", `realm_id = '${pro.id}'`),
        });
        expect(missionIds.length).toBeGreaterThanOrEqual(5);
        expect(remaining).toEqual({
          archived: [],
          choices: [],
          intels: 0,
          messages: [],
          missions: 0,
          rituals: [],
          threads: [],
          turns: [],
          workspaces: 0,
        });
      }),
    ),
  );

  it.live("erases the history of lore the owner had already deleted in the Realm", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        // A Realm holding nothing is deleted at once, with no archive to erase.
        yield* makeQuest(pro.id, null);
        const save = (realmId: RealmId, text: string) =>
          call({ _tag: "SaveIntel", kind: "Fact", realmId, requestId: crypto.randomUUID(), text });
        const deleted = yield* save(pro.id, "Pro deploys on Fridays");
        const kept = yield* save(defaultRealmId, "Home deploys on Mondays");
        yield* call({ _tag: "DeleteIntel", loreEntryId: deleted });
        yield* call({ _tag: "DeleteIntel", loreEntryId: kept });

        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        yield* eraseArchivedRealm(pro.id);

        const history = yield* sql<{ id: string }>`SELECT DISTINCT intel_id AS id FROM intel_history`;
        expect(history.map((row) => row.id)).toEqual([kept]);
      }),
    ),
  );

  it.live("erases the history of deleted lore when a Realm holding nothing else is deleted at once", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        const deleted = yield* call({
          _tag: "SaveIntel",
          kind: "Fact",
          realmId: pro.id,
          requestId: crypto.randomUUID(),
          text: "Pro deploys on Fridays",
        });
        yield* call({ _tag: "DeleteIntel", loreEntryId: deleted });

        yield* call({ _tag: "DeleteRealm", realmId: pro.id });

        expect(yield* listArchivedRealms).toEqual([]);
        expect(yield* sql`SELECT id FROM intel_history`).toEqual([]);
      }),
    ),
  );

  it.live("leaves the quests and Outposts of other Realms untouched", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        yield* makeQuest(pro.id, null);
        const kept = yield* makeQuest(defaultRealmId, null);
        const keptOutpost = yield* makeOutpost(defaultRealmId, "home");
        yield* call({ _tag: "DeleteRealm", realmId: pro.id });
        yield* eraseArchivedRealm(pro.id);
        expect(yield* countRows("missions", `id = '${kept.missionId}'`)).toBe(1);
        expect(yield* countRows("workspaces", `id = '${keptOutpost}'`)).toBe(1);
      }),
    ),
  );
});
