import type { MissionId, RealmId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { createRealm, listArchivedRealms } from "../../src/work/realms.ts";
import { call, open, settle } from "./service.ts";

/** Default CreateRealm request for tests that only need a named Realm. */
export const createRealmRequestOf = (name: string) =>
  ({
    _tag: "CreateRealm",
    crest: { number: 21 },
    look: "Dark",
    name,
    theme: { _tag: "Classic", name: "TokyoNight" },
  }) as const;

/** Creates an active Realm with the given name. */
export const makeRealm = (name: string) => createRealm(createRealmRequestOf(name));

/** Asks to erase the archived Realm as the owner who sees its archive does. */
export const eraseArchivedRealm = (realmId: RealmId) =>
  Effect.gen(function* () {
    const seen = (yield* listArchivedRealms).find((realm) => realm.id === realmId);
    return yield* call({ _tag: "EraseRealm", archivedAt: seen?.archivedAt ?? 0, realmId });
  });

/** Lists the dashboard's quests and Outposts, as the owner's board does. */
export const listBoard = (isArchived = false) =>
  call({ _tag: "ListMissions", isArchived, search: null, state: null, workspaceId: null });

/** Creates an Outpost without a folder in the Realm and returns its identifier. */
export const makeOutpost = (realmId: RealmId, name: string) =>
  Effect.gen(function* () {
    yield* call({ _tag: "CreateOutpost", name, path: null, realmId });
    const found = (yield* listBoard()).workspaces.find((outpost) => outpost.name === name);
    if (found === undefined) return yield* Effect.die(new Error(`No Outpost ${name}`));
    return found.id;
  });

/** Starts an empty quest in the Outpost, or in the Realm's Borderlands when no Outpost is given. */
export const makeQuest = (realmId: RealmId, outpostId: WorkspaceId | null) =>
  call({ _tag: "StartEmptyQuest", outpostId, realmId, requestId: crypto.randomUUID() });

/** Opens an errand under the quest's top thread and waits until it is at work. */
export const startWork = (quest: { readonly missionId: MissionId; readonly threadId: ThreadId }) =>
  Effect.gen(function* () {
    const errand = yield* open(quest.threadId, "wait 5000");
    yield* settle(quest.missionId, (detail) => detail.thread.state === "Underway", errand.threadId);
    return errand;
  });

/** The text of every journal entry of the quest, oldest first. */
export const journalOf = (missionId: MissionId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql<{
      text: string;
    }>`SELECT text FROM journal_entries WHERE mission_id = ${missionId} ORDER BY number`;
    return rows.map((row) => row.text);
  });

/** Counts the rows of a table that the SQL condition selects. */
export const countRows = (table: "intels" | "missions" | "rituals" | "threads" | "workspaces", where: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const [row] = yield* sql<{
      count: number;
    }>`SELECT COUNT(*) AS count FROM ${sql(table)} WHERE ${sql.literal(where)}`;
    return row?.count ?? 0;
  });
