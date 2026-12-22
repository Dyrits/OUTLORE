import type {
  ArchiveOutpost,
  CreateOutpost,
  CreateRepositoryOutpost,
  FindArchivedOutpost,
  PreviewOutpostArchive,
  RenameOutpost,
  ReorderOutposts,
  RestoreOutpost,
} from "@outlore/contracts";
import { Effect } from "effect";
import type { CommandRunner } from "../command/index.ts";
import { changed } from "../command/index.ts";
import type { FolderAccess } from "../core/index.ts";
import { createOutpostOutcome } from "./outpostCreation.ts";
import {
  archiveOutpost,
  findArchivedOutpost,
  listArchivedOutposts,
  previewOutpostArchive,
  restoreOutpost,
} from "./outpostLifecycle.ts";
import { createRepositoryOutpost } from "./outpostRepositories.ts";
import { createOutpost, renameOutpost, reorderOutposts } from "./workspaces.ts";

/** Outpost request handlers share the command runner's transaction and post-commit cancellation. */
export const outpostHandlers = (commands: CommandRunner, folderAccess: FolderAccess) => ({
  ArchiveOutpost: (given: typeof ArchiveOutpost.Type) =>
    commands.run(archiveOutpost(given.workspaceId, given.snapshot, given.movedQuestIds)),
  CreateOutpost: (given: typeof CreateOutpost.Type) =>
    given.shouldAnswerOutcome
      ? commands.run(createOutpostOutcome(given))
      : commands.run(
          createOutpost(given.path, given.name, given.allowDuplicateName ?? false, given.realmId ?? null).pipe(
            Effect.map(changed),
          ),
        ),
  CreateRepositoryOutpost: (given: typeof CreateRepositoryOutpost.Type) =>
    createRepositoryOutpost(commands, given, folderAccess),
  FindArchivedOutpost: (given: typeof FindArchivedOutpost.Type) => findArchivedOutpost(given.path),
  ListArchivedOutposts: () => listArchivedOutposts,
  PreviewOutpostArchive: (given: typeof PreviewOutpostArchive.Type) => previewOutpostArchive(given.workspaceId),
  RenameOutpost: (given: typeof RenameOutpost.Type) =>
    commands.run(
      renameOutpost(given.workspaceId, given.name, given.allowDuplicateName ?? false).pipe(Effect.map(changed)),
    ),
  ReorderOutposts: (given: typeof ReorderOutposts.Type) =>
    commands.run(reorderOutposts(given.workspaceIds).pipe(Effect.map(changed))),
  RestoreOutpost: (given: typeof RestoreOutpost.Type) => commands.run(restoreOutpost(given)),
});
