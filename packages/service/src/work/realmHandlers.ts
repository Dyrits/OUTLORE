import type {
  CreateRealm,
  DeleteRealm,
  EraseRealm,
  PinOutpost,
  PinQuest,
  PreviewRealmDelete,
  ReadRealmActivity,
  ReorderRealms,
  RestoreRealm,
  SearchErrands,
  UpdateRealm,
} from "@outlore/contracts";
import { Effect } from "effect";
import type { CommandRunner } from "./commands.ts";
import { searchErrands } from "./errandSearch.ts";
import { changed } from "./followUps.ts";
import { pinOutpost, pinQuest } from "./pins.ts";
import { readRealmActivity } from "./realmActivity.ts";
import { deleteRealm, eraseRealm, previewRealmDelete, restoreRealm } from "./realmLifecycle.ts";
import { createRealm, listArchivedRealms, listRealms, reorderRealms, updateRealm } from "./realms.ts";

/** Top-level Realm, Pin, and Realm-activity handlers wired into the service handler table. */
export const realmHandlers = (commands: CommandRunner) => {
  const runChanged = <Value, Failure, Services>(effect: Effect.Effect<Value, Failure, Services>) =>
    commands.run(effect.pipe(Effect.map(changed)));
  return {
    CreateRealm: (given: typeof CreateRealm.Type) => runChanged(createRealm(given)),
    DeleteRealm: (given: typeof DeleteRealm.Type) => commands.run(deleteRealm(given.realmId, given.counts ?? null)),
    EraseRealm: (given: typeof EraseRealm.Type) => eraseRealm(given.realmId, given.archivedAt),
    ListArchivedRealms: () => listArchivedRealms,
    ListRealms: () => listRealms,
    PinOutpost: (given: typeof PinOutpost.Type) => runChanged(pinOutpost(given.outpostId, given.isPinned)),
    PinQuest: (given: typeof PinQuest.Type) => runChanged(pinQuest(given.missionId, given.isPinned)),
    PreviewRealmDelete: (given: typeof PreviewRealmDelete.Type) => previewRealmDelete(given.realmId),
    ReadRealmActivity: (given: typeof ReadRealmActivity.Type) => readRealmActivity(given.realmId),
    ReorderRealms: (given: typeof ReorderRealms.Type) => runChanged(reorderRealms(given.realmIds)),
    RestoreRealm: (given: typeof RestoreRealm.Type) => runChanged(restoreRealm(given.realmId, given.name)),
    SearchErrands: (given: typeof SearchErrands.Type) => searchErrands(given.realmId, given.search),
    UpdateRealm: (given: typeof UpdateRealm.Type) => runChanged(updateRealm(given)),
  };
};
