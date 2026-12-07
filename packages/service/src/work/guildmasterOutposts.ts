import type { WorkspaceId } from "@outlore/contracts";
import { Effect, Match } from "effect";
import { SqlClient } from "effect/sql";
import { type ToolAnswer, toolRefusal, toolText } from "../core/index.ts";
import { changed, unchanged, type WithFollowUps } from "./followUps.ts";
import { consumeReceipt, notAuthorizedText } from "./guildmasterProvenance.ts";
import { checkOutpostCreation, checkOutpostRename } from "./outpostChecks.ts";
import { readChannelRealm, readThreadRealm } from "./questPlacement.ts";
import type { ArgumentsOf } from "./threadTools.ts";
import { createOutpost, renameOutpost } from "./workspaces.ts";

// Chronicler's outpost tools (quest coordination, CHG-0174): it makes an outpost and renames one once the exact action is
// authorized by provenance (guildmasterProvenance.ts, CHG-0208). Only Chronicler calls them, and never on its own.

const refused = (text: string): WithFollowUps<ToolAnswer> => unchanged(toolRefusal(text));
const done = (text: string): WithFollowUps<ToolAnswer> => changed(toolText(text));

const countOutposts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ total: number }>`SELECT count(*) AS total FROM workspaces`;
  return row?.total ?? 0;
});

/** `create_outpost`: makes an outpost, tied to a folder or to none; refused for a name or a folder that an outpost already has. */
export const createOutpostByGuildmaster = Effect.fnUntraced(
  function* (callerId: string, args: ArgumentsOf<"create_outpost">) {
    const channelRealmId = yield* readChannelRealm(callerId);
    return yield* Match.valueTags(yield* checkOutpostCreation(args, channelRealmId), {
      Clear: Effect.fnUntraced(function* (checked) {
        const { folder, name } = checked;
        if (!(yield* consumeReceipt(callerId, "create_outpost", args))) return refused(notAuthorizedText);
        const before = yield* countOutposts;
        // The outpost rules decide last which folder is the outpost's: a folder that already has an outpost keeps it,
        // whatever name is given, and nothing is made then.
        // The outpost joins the Realm Chronicler is speaking in: its channel's outpost's, else the default Realm.
        yield* createOutpost(folder, name, checked.hasDuplicateName, yield* readThreadRealm(callerId));
        if ((yield* countOutposts) === before)
          return refused(`Not done: the folder ${folder} already belongs to an outpost. Rename that outpost instead.`);
        return done(
          `Made the outpost "${name}" ${folder === null ? "tied to no folder" : `tied to ${folder}`}. Tell the owner in a sentence.`,
        );
      }),
      Refused: ({ text }) => Effect.succeed(refused(text)),
    });
  },
  // A failure of the outpost rules, such as a folder that does not exist, comes back to Chronicler as a refusal.
  Effect.catchTag("ServiceFailure", (failure) => Effect.succeed(refused(`Not done: ${failure.message}`))),
);

/** `rename_outpost`: renames an outpost; refused for an unknown outpost or a name another outpost has. */
export const renameOutpostByGuildmaster = Effect.fnUntraced(
  function* (callerId: string, args: ArgumentsOf<"rename_outpost">) {
    const channelRealmId = yield* readChannelRealm(callerId);
    return yield* Match.valueTags(yield* checkOutpostRename(args, channelRealmId), {
      Clear: Effect.fnUntraced(function* (checked) {
        if (!(yield* consumeReceipt(callerId, "rename_outpost", args))) return refused(notAuthorizedText);
        yield* renameOutpost(checked.outpost.id as WorkspaceId, checked.name, checked.hasDuplicateName);
        return done(`Renamed the outpost "${checked.outpost.name}" to "${checked.name}".`);
      }),
      Refused: ({ text }) => Effect.succeed(refused(text)),
    });
  },
  // A failure of the outpost rules, such as a folder that does not exist, comes back to Chronicler as a refusal.
  Effect.catchTag("ServiceFailure", (failure) => Effect.succeed(refused(`Not done: ${failure.message}`))),
);
