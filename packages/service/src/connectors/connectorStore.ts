import type { ConnectorChoiceLevel, MissionId, RealmId, WorkspaceId } from "@outlore/contracts";
import { Effect, Match, Option, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { capabilities } from "../policy/index.ts";
import { isQuestKindOf } from "../quests/index.ts";
import type { ConnectorChoices, Subject, SwitchChoice } from "./availability.ts";

// The connectors' stored choices (connectors blueprint, Stored choices): own tables, written inside the caller's transaction, nothing else in `core/` changed.
// Callers run the writes in a transaction.

/** The options a connector keeps: Apple apps' chosen apps, and the address of its own server chosen at install. */
const Options = Schema.Struct({
  apps: Schema.optionalKey(Schema.Array(Schema.String)),
  instanceUrl: Schema.optionalKey(Schema.String),
});
const decodeOptions = Schema.decodeUnknownOption(Schema.fromJsonString(Options));

/** One installed connector as stored. */
export type ConnectorRecord = {
  /** The apps chosen, or null when the connector has none. */
  readonly apps: ReadonlyArray<string> | null;
  readonly id: string;
  readonly installedAt: number;
  /** The address of the owner's own server, chosen at install, or null for the connector's default one. */
  readonly instanceUrl: string | null;
  readonly isEnabled: boolean;
  readonly isRemoving: boolean;
  /** Why it Needs connecting after a refused sign-in or permission, or null. */
  readonly needs: string | null;
};

type ConnectorRow = {
  readonly id: string;
  readonly installedAt: number;
  readonly isEnabled: number;
  readonly isRemoving: number;
  readonly needs: string | null;
  readonly options: string;
};

const recordOf = (row: ConnectorRow): ConnectorRecord => {
  const options = Option.getOrNull(decodeOptions(row.options));
  return {
    apps: options?.apps ?? null,
    id: row.id,
    installedAt: row.installedAt,
    instanceUrl: options?.instanceUrl ?? null,
    isEnabled: row.isEnabled === 1,
    isRemoving: row.isRemoving === 1,
    needs: row.needs,
  };
};

/** Every installed connector, in the order they were installed. */
export const readConnectorRecords = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<ConnectorRow>`SELECT id, installed_at AS installedAt, is_enabled AS isEnabled,
    is_removing AS isRemoving, needs, options FROM connectors ORDER BY installed_at, id`;
  return rows.map(recordOf);
});

/** One installed connector, or null. */
export const readConnectorRecord = Effect.fnUntraced(function* (connectorId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<ConnectorRow>`SELECT id, installed_at AS installedAt, is_enabled AS isEnabled,
    is_removing AS isRemoving, needs, options FROM connectors WHERE id = ${connectorId}`;
  return row === undefined ? null : recordOf(row);
});

/** Installs a connector: enabled everywhere, with the apps chosen when it has apps and the address of its own server when one was given. */
export const insertConnector = Effect.fnUntraced(function* (
  connectorId: string,
  apps: ReadonlyArray<string> | null,
  now: number,
  instanceUrl: string | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  const options = JSON.stringify({
    ...(apps === null ? {} : { apps }),
    ...(instanceUrl === null ? {} : { instanceUrl }),
  });
  yield* sql`INSERT INTO connectors (id, installed_at, is_enabled, is_removing, options)
    VALUES (${connectorId}, ${now}, 1, 0, ${options})`;
});

/** Sets the global switch. */
export const writeEnabled = Effect.fnUntraced(function* (connectorId: string, isEnabled: boolean) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE connectors SET is_enabled = ${isEnabled ? 1 : 0} WHERE id = ${connectorId}`;
});

/** Sets the apps chosen. */
export const writeApps = Effect.fnUntraced(function* (connectorId: string, apps: ReadonlyArray<string>) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE connectors SET options = json_set(options, '$.apps', json(${JSON.stringify(apps)})) WHERE id = ${connectorId}`;
});

/** Records why the connector Needs connecting, or clears it with null. */
export const writeNeeds = Effect.fnUntraced(function* (connectorId: string, needs: string | null) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE connectors SET needs = ${needs} WHERE id = ${connectorId}`;
});

/** The first step of a removal: the connector is unusable from here on. */
export const markRemoving = Effect.fnUntraced(function* (connectorId: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE connectors SET is_removing = 1 WHERE id = ${connectorId}`;
});

/**
 * The last step of a removal: the connector's rows (its choices and tool switches go with it) and its standing permissions.
 * The permissions are those of the connector capability whose pattern begins `<id>/`, compared by prefix with `substr`, since `_` in an id would be a wildcard in `LIKE`.
 */
export const deleteConnector = Effect.fnUntraced(function* (connectorId: string) {
  const sql = yield* SqlClient.SqlClient;
  const prefix = `${connectorId}/`;
  yield* sql`DELETE FROM standing_permissions WHERE sentence = ${capabilities.useConnectorTool}
    AND substr(pattern, 1, ${prefix.length}) = ${prefix}`;
  yield* sql`DELETE FROM connector_choices WHERE connector_id = ${connectorId}`;
  yield* sql`DELETE FROM connector_tools WHERE connector_id = ${connectorId}`;
  yield* sql`DELETE FROM connectors WHERE id = ${connectorId}`;
});

type ChoiceRow = {
  readonly choice: SwitchChoice;
  readonly kind: string;
  readonly missionId: MissionId | null;
  readonly realmId: RealmId | null;
  readonly workspaceId: WorkspaceId | null;
};

/** The level a stored row belongs to, or null for a row whose kind is unknown or whose key column is empty. */
const levelOfRow = (row: ChoiceRow): ConnectorChoiceLevel | null => {
  if ((row.kind === "Realm" || row.kind === "Borderlands") && row.realmId !== null)
    return { _tag: row.kind, realmId: row.realmId };
  if (row.kind === "Outpost" && row.workspaceId !== null) return { _tag: "Outpost", outpostId: row.workspaceId };
  if (row.kind === "Quest" && row.missionId !== null) return { _tag: "Quest", missionId: row.missionId };
  return null;
};

/** The explicit choices of a connector. */
export const readChoices = Effect.fnUntraced(function* (connectorId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows =
    yield* sql<ChoiceRow>`SELECT kind, realm_id AS realmId, workspace_id AS workspaceId, mission_id AS missionId, choice
    FROM connector_choices WHERE connector_id = ${connectorId}`;
  const borderlands = new Map<RealmId, SwitchChoice>();
  const outposts = new Map<string, SwitchChoice>();
  const quests = new Map<string, SwitchChoice>();
  const realms = new Map<RealmId, SwitchChoice>();
  for (const row of rows) {
    const level = levelOfRow(row);
    if (level === null) continue;
    Match.valueTags(level, {
      Borderlands: ({ realmId }) => borderlands.set(realmId, row.choice),
      Outpost: ({ outpostId }) => outposts.set(outpostId, row.choice),
      Quest: ({ missionId }) => quests.set(missionId, row.choice),
      Realm: ({ realmId }) => realms.set(realmId, row.choice),
    });
  }
  return { borderlands, outposts, quests, realms } satisfies ConnectorChoices;
});

/** The columns a level's choice is keyed by: a Realm and a Realm's Borderlands by Realm, an outpost by outpost, a quest by quest. */
const columnsOf = (level: ConnectorChoiceLevel) =>
  Match.valueTags(level, {
    Borderlands: ({ realmId }) => ({ missionId: null, outpostId: null, realmId }),
    Outpost: ({ outpostId }) => ({ missionId: null, outpostId, realmId: null }),
    Quest: ({ missionId }) => ({ missionId, outpostId: null, realmId: null }),
    Realm: ({ realmId }) => ({ missionId: null, outpostId: null, realmId }),
  });

/** Writes an explicit choice at a level, or removes it (Reset, back to Inherit) with null. */
export const writeChoice = Effect.fnUntraced(function* (
  connectorId: string,
  level: ConnectorChoiceLevel,
  choice: SwitchChoice | null,
) {
  const sql = yield* SqlClient.SqlClient;
  const { missionId, outpostId, realmId } = columnsOf(level);
  yield* sql`DELETE FROM connector_choices WHERE connector_id = ${connectorId} AND kind = ${level._tag}
    AND realm_id IS ${realmId} AND workspace_id IS ${outpostId} AND mission_id IS ${missionId}`;
  if (choice !== null)
    yield* sql`INSERT INTO connector_choices (connector_id, kind, realm_id, workspace_id, mission_id, choice)
      VALUES (${connectorId}, ${level._tag}, ${realmId}, ${outpostId}, ${missionId}, ${choice})`;
});

/** The tools of a connector switched off, by exact name. */
export const readOffTools = Effect.fnUntraced(function* (connectorId: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ tool: string }>`SELECT tool FROM connector_tools WHERE connector_id = ${connectorId}`;
  return new Set(rows.map((row) => row.tool));
});

/** Switches one tool off (a row) or on (no row). */
export const writeToolSwitch = Effect.fnUntraced(function* (connectorId: string, tool: string, isOn: boolean) {
  const sql = yield* SqlClient.SqlClient;
  if (isOn) yield* sql`DELETE FROM connector_tools WHERE connector_id = ${connectorId} AND tool = ${tool}`;
  else yield* sql`INSERT OR IGNORE INTO connector_tools (connector_id, tool) VALUES (${connectorId}, ${tool})`;
});

/** Whether an outpost exists, so a choice is not stored for one that does not. */
export const hasOutpost = Effect.fnUntraced(function* (outpostId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ id: string }>`SELECT id FROM workspaces WHERE id = ${outpostId}`;
  return row !== undefined;
});

/** Whether a quest exists. */
export const hasQuest = Effect.fnUntraced(function* (missionId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ id: string }>`SELECT id FROM missions WHERE id = ${missionId}`;
  return row !== undefined;
});

/** Whether an active Realm with this id exists. */
export const hasRealm = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ id: string }>`SELECT id FROM realms WHERE id = ${realmId} AND archived_at IS NULL`;
  return row !== undefined;
});

/**
 * Who a thread asks as, read at the time of asking so a quest's move needs no migration: Chronicler's, or its quest with its Realm and top thread's outpost.
 * Null when the thread does not exist.
 */
export const readSubject = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ isChronicler: number; missionId: string; outpostId: string | null; realmId: RealmId }>`
    SELECT m.id AS missionId, ${isQuestKindOf(sql, "chronicler")} AS isChronicler, m.realm_id AS realmId, top.workspace_id AS outpostId
    FROM threads t JOIN missions m ON m.id = t.mission_id JOIN threads top ON top.id = m.top_thread_id
    WHERE t.id = ${threadId}`;
  if (row === undefined) return null;
  return row.isChronicler === 1
    ? ({ _tag: "Chronicler" } satisfies Subject)
    : ({ _tag: "Quest", missionId: row.missionId, outpostId: row.outpostId, realmId: row.realmId } satisfies Subject);
});

/** Erases the choices stored for a Realm and for its Outposts. Callers run it before the Outposts are gone. */
export const eraseRealmChoices = Effect.fnUntraced(function* (realmId: RealmId, outpostIds: ReadonlyArray<string>) {
  const sql = yield* SqlClient.SqlClient;
  if (outpostIds.length > 0) yield* sql`DELETE FROM connector_choices WHERE workspace_id IN ${sql.in(outpostIds)}`;
  yield* sql`DELETE FROM connector_choices WHERE realm_id = ${realmId}`;
});
