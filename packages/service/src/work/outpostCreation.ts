import { basename } from "node:path";
import { type CreateOutpost, type OutpostCreation, outpostSlugOf } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { changed, unchanged } from "../command/index.ts";
import { invalid, realFolderOf } from "../core/index.ts";
import { requireFolderInRealm } from "./outpostFolderRealm.ts";
import { findArchivedOutpost } from "./outpostLifecycle.ts";
import { hasActiveOutpostName } from "./outpostResolution.ts";
import { createOutpost } from "./workspaces.ts";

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
