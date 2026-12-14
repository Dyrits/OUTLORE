import { randomUUID } from "node:crypto";
import {
  CompanionPresets,
  type CreateRealm,
  companionPresetsErrorOf,
  defaultRealmId,
  defaultRealmTheme,
  isSeededRealmAppearance,
  type Realm,
  RealmId,
  type RealmLook,
  RealmTheme,
  Tier,
  type UpdateRealm,
} from "@outlore/contracts";
import { Clock, Effect, Option, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";

type RealmRow = {
  readonly archivedAt: number | null;
  readonly createdAt: number;
  readonly crestNumber: number;
  readonly defaultCompanionJson: string | null;
  readonly id: string;
  readonly look: RealmLook;
  readonly name: string;
  readonly position: number;
  readonly presetsJson: string | null;
  readonly themeJson: string;
};

const selectRealmColumns = `id, name, crest_number AS crestNumber,
  theme_json AS themeJson, look, position, default_companion_json AS defaultCompanionJson,
  presets_json AS presetsJson, archived_at AS archivedAt, created_at AS createdAt`;

const decodeTheme = Schema.decodeUnknownOption(Schema.fromJsonString(RealmTheme));
const decodeTier = Schema.decodeUnknownOption(Schema.fromJsonString(Tier));
const decodePresets = Schema.decodeUnknownOption(Schema.fromJsonString(CompanionPresets));

/** A stored optional JSON column, null when it is empty or no longer decodes. */
const savedOrNull = <A>(raw: string | null, decode: (text: string) => Option.Option<A>) =>
  raw === null ? null : Option.getOrNull(decode(raw));

const toRealm = (row: RealmRow): Realm => ({
  archivedAt: row.archivedAt,
  createdAt: row.createdAt,
  crest: { number: row.crestNumber },
  defaultCompanion: savedOrNull(row.defaultCompanionJson, decodeTier),
  id: RealmId.make(row.id),
  look: row.look,
  name: row.name,
  position: row.position,
  presets: savedOrNull(row.presetsJson, decodePresets),
  // A theme that no longer decodes shows the default one, so a damaged row never hides its Realm.
  theme: Option.getOrElse(decodeTheme(row.themeJson), () => defaultRealmTheme),
});

/** Lists active Realms on this host in display order. */
export const listRealms = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<RealmRow>`
    SELECT ${sql.literal(selectRealmColumns)} FROM realms
    WHERE archived_at IS NULL ORDER BY position ASC, created_at ASC`;
  return rows.map(toRealm);
});

/** Lists archived Realms on this host, most recently archived first. */
export const listArchivedRealms = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<RealmRow>`
    SELECT ${sql.literal(selectRealmColumns)} FROM realms
    WHERE archived_at IS NOT NULL ORDER BY archived_at DESC, created_at DESC`;
  return rows.map(toRealm);
});

/** Reads one Realm by identifier, or null when absent. */
export const readRealm = Effect.fnUntraced(function* (realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<RealmRow>`SELECT ${sql.literal(selectRealmColumns)} FROM realms WHERE id = ${realmId}`;
  return row === undefined ? null : toRealm(row);
});

/** Returns an active Realm or fails with NotFound. */
export const requireActiveRealm = Effect.fnUntraced(function* (realmId: RealmId) {
  const realm = yield* readRealm(realmId);
  if (realm === null || realm.archivedAt !== null) return yield* notFound(`Realm ${realmId} not found.`);
  return realm;
});

/** Reads the Realm new work goes to when none is named: Iskios while it is active, otherwise the first active Realm; fails with NotFound when none is active. */
export const readDefaultRealmId = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const [iskios] = yield* sql<{ id: string }>`
    SELECT id FROM realms WHERE id = ${defaultRealmId} AND archived_at IS NULL`;
  if (iskios !== undefined) return defaultRealmId;
  const [first] = yield* sql<{ id: string }>`
    SELECT id FROM realms WHERE archived_at IS NULL ORDER BY position ASC, created_at ASC LIMIT 1`;
  if (first === undefined) return yield* notFound("No Realm is active.");
  return RealmId.make(first.id);
});

/** Fails with Invalid when another active Realm already uses the name, whatever its case. */
export const requireUniqueRealmName = Effect.fnUntraced(function* (name: string, exceptId: RealmId | null) {
  const sql = yield* SqlClient.SqlClient;
  const [existing] = yield* sql<{ id: string }>`
    SELECT id FROM realms WHERE archived_at IS NULL AND LOWER(name) = LOWER(${name.trim()})
    ${exceptId === null ? sql`` : sql`AND id != ${exceptId}`} LIMIT 1`;
  if (existing !== undefined) return yield* invalid(`A Realm named "${name.trim()}" already exists.`);
});

/** Creates a new active Realm on this host. */
export const createRealm = Effect.fnUntraced(function* (given: typeof CreateRealm.Type) {
  const sql = yield* SqlClient.SqlClient;
  const name = given.name.trim();
  yield* requireUniqueRealmName(name, null);
  const now = yield* Clock.currentTimeMillis;
  const [order] = yield* sql<{ nextPosition: number }>`
    SELECT COALESCE(MAX(position), -1) + 1 AS nextPosition FROM realms WHERE archived_at IS NULL`;
  const id = RealmId.make(randomUUID());
  yield* sql`INSERT INTO realms (
    id, name, crest_number, theme_json, look, position, default_companion_json, presets_json, archived_at, created_at
  ) VALUES (
    ${id}, ${name}, ${given.crest.number}, ${JSON.stringify(given.theme)},
    ${given.look}, ${order?.nextPosition ?? 0}, NULL, NULL, NULL, ${now}
  )`;
  return yield* requireActiveRealm(id);
});

/** Updates an active Realm's name, Crest, theme, Look, default Companion, or presets. */
export const updateRealm = Effect.fnUntraced(function* (given: typeof UpdateRealm.Type) {
  const sql = yield* SqlClient.SqlClient;
  const current = yield* requireActiveRealm(given.realmId);
  // Checked in the update's own transaction, so an appearance chosen since the caller read the Realm is never replaced.
  if (given.shouldRequireSeededAppearance === true && !isSeededRealmAppearance(current)) return current;
  const nextName = given.name === undefined ? current.name : given.name.trim();
  if (nextName.toLowerCase() !== current.name.toLowerCase()) yield* requireUniqueRealmName(nextName, current.id);
  const nextCrest = given.crest ?? current.crest;
  const nextTheme = given.theme ?? current.theme;
  const nextLook = given.look ?? current.look;
  const nextDefaultCompanion = given.defaultCompanion === undefined ? current.defaultCompanion : given.defaultCompanion;
  const nextPresets = given.presets === undefined ? current.presets : given.presets;
  // Validate only newly submitted presets so legacy rows with unchecked presets do not block unrelated Realm updates.
  if (given.presets !== undefined && given.presets !== null) {
    const presetError = companionPresetsErrorOf(given.presets);
    if (presetError !== null) return yield* invalid(presetError);
  }
  yield* sql`UPDATE realms SET
    name = ${nextName},
    crest_number = ${nextCrest.number},
    theme_json = ${JSON.stringify(nextTheme)},
    look = ${nextLook},
    default_companion_json = ${nextDefaultCompanion === null ? null : JSON.stringify(nextDefaultCompanion)},
    presets_json = ${nextPresets === null ? null : JSON.stringify(nextPresets)}
    WHERE id = ${current.id}`;
  return yield* requireActiveRealm(current.id);
});

/** Reorders active Realms on this host: the ids given come first, and any active Realm left out follows in its current order. */
export const reorderRealms = Effect.fnUntraced(function* (realmIds: ReadonlyArray<RealmId>) {
  const sql = yield* SqlClient.SqlClient;
  const active = yield* sql<{ id: string }>`
    SELECT id FROM realms WHERE archived_at IS NULL ORDER BY position ASC, created_at ASC`;
  const activeIds = new Set(active.map((row) => row.id));
  const seen = new Set<string>();
  for (const id of realmIds) {
    if (!activeIds.has(id)) return yield* notFound(`Realm ${id} not found.`);
    if (seen.has(id)) return yield* invalid("Realm order cannot repeat an identifier.");
    seen.add(id);
  }
  const rest = active.map((row) => row.id).filter((id) => !seen.has(id));
  for (const [position, id] of [...realmIds, ...rest].entries())
    yield* sql`UPDATE realms SET position = ${position} WHERE id = ${id}`;
  return null;
});
