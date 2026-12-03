import { basename } from "node:path";
import { type CreateOutpost, type OutpostCreation, outpostSlugOf, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, realFolderOf } from "../core/index.ts";
import { changed, unchanged } from "./followUps.ts";
import { findArchivedOutpost } from "./outpostLifecycle.ts";
import { hasActiveOutpostName } from "./outpostResolution.ts";
import { createOutpost } from "./workspaces.ts";

/** Refuses a folder whose outpost, active or archived, is in another Realm than the one asked for, where it would never appear. */
const requireFolderInRealm = Effect.fnUntraced(function* (folder: string, realmId: RealmId) {
  const sql = yield* SqlClient.SqlClient;
  const [held] = yield* sql<{ isArchived: number; isRealmArchived: number; name: string; realmName: string }>`
    SELECT w.name, r.name AS realmName, w.archived_at IS NOT NULL AS isArchived,
        r.archived_at IS NOT NULL AS isRealmArchived
      FROM workspaces w JOIN realms r ON r.id = w.realm_id
      WHERE w.path = ${folder} AND w.realm_id != ${realmId}`;
  if (held === undefined) return;
  const outpost = held.isArchived === 1 ? "archived Outpost" : "Outpost";
  const realm = held.isRealmArchived === 1 ? "archived Realm" : "Realm";
  const remedy = held.isRealmArchived === 1 ? "Restore that Realm first." : "Switch to that Realm to use it.";
  return yield* invalid(
    `This folder is the ${outpost} "${held.name}" of the ${realm} "${held.realmName}", and an Outpost stays in its Realm. ${remedy}`,
  );
});

/** Checks recovery and name acknowledgement in the same transaction that creates the outpost. */
export const createOutpostOutcome = Effect.fn("createOutpostOutcome")(function* (given: typeof CreateOutpost.Type) {
  const sql = yield* SqlClient.SqlClient;
  const folder = given.path === null ? null : yield* realFolderOf(given.path);
  if (given.path !== null && folder === null) return yield* invalid(`No folder at ${given.path}.`);
  if (folder !== null) {
    if (given.realmId !== undefined) yield* requireFolderInRealm(folder, given.realmId);
    const archived = yield* findArchivedOutpost(folder);
    if (archived !== null) return unchanged<OutpostCreation>({ _tag: "ArchivedMatch", archived });
  }
  const [existing] =
    folder === null ? [] : yield* sql<{ id: string }>`SELECT id FROM workspaces WHERE path = ${folder}`;
  const name = outpostSlugOf(given.name) || (folder === null ? "" : outpostSlugOf(basename(folder)));
  if (!given.allowDuplicateName) {
    if (yield* hasActiveOutpostName(name, existing?.id ?? null))
      return unchanged<OutpostCreation>({ _tag: "NameTaken", name });
  }
  yield* createOutpost(folder, name, given.allowDuplicateName ?? false, given.realmId ?? null);
  return changed<OutpostCreation>({ _tag: "Created" });
});
