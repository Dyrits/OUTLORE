import type { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

type OutpostMatch = {
  readonly id: string;
  readonly name: string;
  readonly path: string | null;
  readonly realmId: RealmId;
};

/** Lists active outposts matching the name or reserved folder, including state used for authorization. */
export const listOutpostCollisions = Effect.fnUntraced(function* (
  name: string,
  folder: string | null = null,
  exceptId: string | null = null,
  realmId: RealmId | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<OutpostMatch>`SELECT id, name, path, realm_id AS realmId FROM workspaces WHERE archived_at IS NULL
    AND (lower(name) = lower(${name}) OR path = ${folder}) AND id IS NOT ${exceptId}
    AND (${realmId} IS NULL OR realm_id = ${realmId}) ORDER BY id`;
});

/** Tells whether an active outpost other than the given one already uses the name (scoped to one Realm when given). */
export const hasActiveOutpostName = (name: string, exceptId: string | null = null, realmId: RealmId | null = null) =>
  listOutpostCollisions(name, null, exceptId, realmId).pipe(Effect.map((matches) => matches.length > 0));

/** Resolves an exact folder or ID first, then returns all eligible name matches for the caller to disambiguate. */
export const findOutpostMatches = Effect.fnUntraced(function* (
  given: string,
  shouldRequireFolder: boolean,
  realmId: RealmId | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  const wanted = given.trim();
  const [exact] =
    yield* sql<OutpostMatch>`SELECT id, name, path, realm_id AS realmId FROM workspaces WHERE archived_at IS NULL
    AND (id = ${wanted} OR path = ${wanted}) AND (${shouldRequireFolder ? 1 : 0} = 0 OR path IS NOT NULL)
    AND (${realmId} IS NULL OR realm_id = ${realmId})`;
  if (exact !== undefined) return [exact];
  const matches = yield* listOutpostCollisions(wanted, null, null, realmId);
  return shouldRequireFolder ? matches.filter((outpost) => outpost.path !== null) : matches;
});
