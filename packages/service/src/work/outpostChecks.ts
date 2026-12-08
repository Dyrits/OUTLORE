import { outpostSlugOf, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { realFolderOf } from "../core/index.ts";
import { findOutpostMatches, hasActiveOutpostName } from "./outpostResolution.ts";
import { readDefaultRealmId } from "./realms.ts";

// The checks Chronicler's outpost tools make before they act. The provenance module (guildmasterProvenance.ts) runs the
// same ones to decide whether there is anything to ask the owner about, so an action a tool would refuse is never
// put to them as a question.

/** What an outpost tool found before acting: a refusal with the words that tell Chronicler why, or what it would act on. */
export type OutpostCheck<Clear> =
  | { readonly _tag: "Refused"; readonly text: string }
  | ({ readonly _tag: "Clear" } & Clear);

const refused = (text: string) => ({ _tag: "Refused", text }) as const;

/**
 * `create_outpost` checks folder uniqueness and reports an active name collision for explicit confirmation. The name is
 * checked in the Realm the Outpost will join: the given one, else the default Realm, as `createOutpost` places it.
 */
export const checkOutpostCreation = Effect.fnUntraced(function* (
  given: {
    readonly folder?: string | undefined;
    readonly name: string;
  },
  realmId: RealmId | null = null,
) {
  const sql = yield* SqlClient.SqlClient;
  const name = outpostSlugOf(given.name);
  if (name === "") return refused("Not done: an outpost needs a name.");
  const destinationRealmId = realmId ?? (yield* readDefaultRealmId);
  const hasDuplicateName = yield* hasActiveOutpostName(name, null, destinationRealmId);
  const folder = given.folder === undefined || given.folder.trim() === "" ? null : given.folder.trim();
  const real = folder === null ? null : ((yield* realFolderOf(folder)) ?? folder);
  if (real !== null) {
    const [tied] = yield* sql<{ id: string }>`SELECT id FROM workspaces WHERE path = ${real} LIMIT 1`;
    if (tied !== undefined)
      return refused(`Not done: the folder ${folder} already belongs to an outpost. Rename that outpost instead.`);
  }
  return { _tag: "Clear", folder, hasDuplicateName, name, real, realmId: destinationRealmId } as const;
});

/**
 * `rename_outpost` resolves one unambiguous target (within the caller's Realm when given) and reports whether the proposed
 * name needs a warning: a collision is one in the Outpost's own Realm, as `renameOutpost` validates it.
 */
export const checkOutpostRename = Effect.fnUntraced(function* (
  given: {
    readonly name: string;
    readonly outpost: string;
  },
  realmId: RealmId | null = null,
) {
  const matches = yield* findOutpostMatches(given.outpost, false, realmId);
  const [outpost] = matches;
  if (outpost === undefined || matches.length > 1)
    return refused(`Not done: no outpost "${given.outpost}" matches uniquely. Use its id or folder when names repeat.`);
  const name = outpostSlugOf(given.name);
  if (name === "") return refused("Not done: an outpost needs a name.");
  const hasDuplicateName = yield* hasActiveOutpostName(name, outpost.id, outpost.realmId);
  return { _tag: "Clear", hasDuplicateName, name, outpost } as const;
});
