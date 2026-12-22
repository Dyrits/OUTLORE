import { Effect } from "effect";
import { changed } from "../command/index.ts";
import {
  deleteLoreEntryByOwner,
  editLoreEntryByOwner,
  pinLoreEntryByOwner,
  readLoreHistory,
  readLoreView,
  resolveLoreChange,
  resolveLoreProposal,
  restoreLoreEntryByOwner,
  saveLoreEntryByOwner,
  undoLoreChange,
} from "../lore/index.ts";
import type { HandlerDependencies, OwnerHandlers } from "./requestContext.ts";
/** Requests for lore share the service request context. */
export const loreHandlers = ({ change, commands }: Pick<HandlerDependencies, "change" | "commands">) =>
  ({
    DeleteIntel: (given) => change(deleteLoreEntryByOwner(given.loreEntryId)),
    EditIntel: (given) => change(editLoreEntryByOwner(given.loreEntryId, given.text)),
    ListIntel: (list) =>
      readLoreView(list.scope, list.state, list.threadId, list.workspaceId ?? null, list.realmId ?? null),
    PinIntel: (given) => change(pinLoreEntryByOwner(given.loreEntryId, given.isPinned)),
    ReadIntelHistory: (read) => readLoreHistory(read.loreEntryId),
    ResolveIntelChange: (given) => change(resolveLoreChange(given.changeId, given.isApproved)),
    ResolveIntelProposal: (given) => change(resolveLoreProposal(given.proposalId, given.isApproved)),
    RestoreIntel: (given) => change(restoreLoreEntryByOwner(given.loreEntryId)),
    // Once per request: the owner trying again after a lost answer gets the entry already saved, not a second one.
    SaveIntel: (given) =>
      commands.run(
        commands.once(
          given.requestId,
          given._tag,
          Effect.map(saveLoreEntryByOwner(given.realmId, given.kind, given.text), (id) => changed(id)),
        ),
      ),
    UndoIntelChange: (given) => change(undoLoreChange(given.entryId)),
  }) satisfies OwnerHandlers<
    | "DeleteIntel"
    | "EditIntel"
    | "ListIntel"
    | "PinIntel"
    | "ReadIntelHistory"
    | "ResolveIntelChange"
    | "ResolveIntelProposal"
    | "RestoreIntel"
    | "SaveIntel"
    | "UndoIntelChange"
  >;
