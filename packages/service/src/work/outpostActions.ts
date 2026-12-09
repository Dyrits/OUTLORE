import { Effect, Match } from "effect";
import { SqlClient } from "effect/sql";
import type { NamedAction } from "../policy/index.ts";
import { checkOutpostCreation, checkOutpostRename } from "./outpostChecks.ts";
import { listOutpostCollisions } from "./outpostResolution.ts";
import { readChannelRealm, readThreadRealm } from "./questPlacement.ts";
import type { ArgumentsOf } from "./threadTools.ts";

type OutpostAction = {
  shouldAsk: boolean;
  named: NamedAction;
  scoped: null;
  state: object;
  summary: string;
};

const duplicateNameNoteOf = (hasDuplicateName: boolean) =>
  hasDuplicateName ? " Another active outpost has this name. Use this name too?" : "";

/** Derives an outpost creation and its collision warning before provenance authorizes the exact action. */
export const deriveOutpostCreation = Effect.fn("deriveOutpostCreation")(function* (
  args: ArgumentsOf<"create_outpost">,
  callerId: string,
) {
  // The Outpost joins the caller's own Realm (the default one for the global Chronicler), and so does its name check.
  const realmId = yield* readThreadRealm(callerId);
  const checked = yield* checkOutpostCreation(args, realmId);
  // A genuinely refused action must not be offered as a question the owner could approve.
  return yield* Match.valueTags(checked, {
    Clear: (outpost) =>
      Effect.gen(function* () {
        const existing = yield* listOutpostCollisions(outpost.name, outpost.real ?? "", null, outpost.realmId);
        return {
          named: { operation: "CreateOutpost", targets: [outpost.name], value: outpost.folder },
          scoped: null,
          shouldAsk: outpost.hasDuplicateName,
          state: { existing, folder: outpost.real, name: outpost.name },
          summary: `Make the outpost "${outpost.name}", ${outpost.real === null ? "tied to no folder" : `tied to ${outpost.real}`}.${duplicateNameNoteOf(outpost.hasDuplicateName)}`,
        } satisfies OutpostAction;
      }),
    Refused: () => Effect.succeed(null),
  });
});

/** Derives an unambiguous outpost rename and binds its warning to the current active rival names. */
export const deriveOutpostRename = Effect.fn("deriveOutpostRename")(function* (
  args: ArgumentsOf<"rename_outpost">,
  callerId: string,
) {
  const sql = yield* SqlClient.SqlClient;
  const channelRealmId = yield* readChannelRealm(callerId);
  const checked = yield* checkOutpostRename(args, channelRealmId);
  return yield* Match.valueTags(checked, {
    Clear: ({ hasDuplicateName, name, outpost }) =>
      Effect.gen(function* () {
        const rivals = (yield* sql<{ name: string }>`SELECT name FROM workspaces
          WHERE id <> ${outpost.id} AND archived_at IS NULL
            AND realm_id = ${outpost.realmId} ORDER BY id`).map((row) => row.name);
        return {
          named: {
            operation: "RenameOutpost",
            rivals,
            targets: [outpost.id, outpost.name, ...(outpost.path === null ? [] : [outpost.path])],
            value: name,
          },
          scoped: null,
          shouldAsk: hasDuplicateName,
          state: { name, outpost, rivals },
          summary: `Rename the outpost "${outpost.name}" to "${name}".${duplicateNameNoteOf(hasDuplicateName)}`,
        } satisfies OutpostAction;
      }),
    Refused: () => Effect.succeed(null),
  });
});
