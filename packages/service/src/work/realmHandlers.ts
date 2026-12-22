import type {
  CreateRealm,
  DeleteRealm,
  EraseRealm,
  PinOutpost,
  PreviewRealmDelete,
  ReadRealmActivity,
  ReadStatusRows,
  ReorderRealms,
  RestoreRealm,
  SearchErrands,
  UpdateRealm,
} from "@outlore/contracts";
import { Effect } from "effect";
import type { CommandRunner } from "../command/index.ts";
import { changed } from "../command/index.ts";
import { searchErrands } from "./errandSearch.ts";
import { pinOutpost } from "./pins.ts";
import { readRealmActivity } from "./realmActivity.ts";
import { deleteRealm, eraseRealm, previewRealmDelete, restoreRealm } from "./realmLifecycle.ts";
import { createRealm, listArchivedRealms, listRealms, reorderRealms, updateRealm } from "./realms.ts";
import type { RealmWatchCounts } from "./realmWatch.ts";
import { readStatusRows } from "./statusRows.ts";

/** Top-level Realm, Pin, and Realm-activity handlers wired into the service handler table. */
export const realmHandlers = (commands: CommandRunner, realmWatch: RealmWatchCounts["Service"]) => {
  const runChanged = <Value, Failure, Services>(effect: Effect.Effect<Value, Failure, Services>) =>
    commands.run(effect.pipe(Effect.map(changed)));
  return {
    CreateRealm: (given: typeof CreateRealm.Type) => runChanged(createRealm(given)),
    DeleteRealm: (given: typeof DeleteRealm.Type) => commands.run(deleteRealm(given.realmId, given.counts ?? null)),
    EraseRealm: (given: typeof EraseRealm.Type) => eraseRealm(given.realmId, given.archivedAt),
    ListArchivedRealms: () => listArchivedRealms,
    ListRealms: () => listRealms,
    PinOutpost: (given: typeof PinOutpost.Type) => runChanged(pinOutpost(given.outpostId, given.isPinned)),
    PreviewRealmDelete: (given: typeof PreviewRealmDelete.Type) => previewRealmDelete(given.realmId),
    ReadRealmActivity: (given: typeof ReadRealmActivity.Type) => readRealmActivity(given.realmId),
    ReadStatusRows: (given: typeof ReadStatusRows.Type) => readStatusRows(given.realmId, given.statuses),
    ReorderRealms: (given: typeof ReorderRealms.Type) => runChanged(reorderRealms(given.realmIds)),
    RestoreRealm: (given: typeof RestoreRealm.Type) => runChanged(restoreRealm(given.realmId, given.name)),
    SearchErrands: (given: typeof SearchErrands.Type) => searchErrands(given.realmId, given.search),
    UpdateRealm: (given: typeof UpdateRealm.Type) => runChanged(updateRealm(given)),
    // Only a screen that asked to watch reaches this: the screen gate turns it into a watch session first (remote/screens.ts).
    WatchRealms: () => realmWatch.read,
  };
};
