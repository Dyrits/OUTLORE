import { Schema } from "effect";
import { RealmId, WorkspaceId } from "./ids.ts";

// Workspaces and the folder browser (workspace-attachment).

/** A folder a thread works in, kept by identity rather than by path (workspace-attachment). */
export const Workspace = Schema.Struct({
  id: WorkspaceId,
  /** Whether the folder still exists at its path. */
  isMissing: Schema.Boolean,
  name: Schema.String,
  path: Schema.String,
});
export type Workspace = typeof Workspace.Type;

/** One folder shown by the folder browser. */
export const Folder = Schema.Struct({ name: Schema.String, path: Schema.String });
export type Folder = typeof Folder.Type;

/** A folder's subfolders, or the browsable roots when `path` is null. */
export const FolderListing = Schema.Struct({
  folders: Schema.Array(Folder),
  /** The folder above, or null at a browsable root and at the list of roots. */
  parent: Schema.NullOr(Schema.String),
  path: Schema.NullOr(Schema.String),
});
export type FolderListing = typeof FolderListing.Type;

/**
 * One outpost the dashboard can filter by (mission-tracking): its quests share its lore. An outpost tied to a folder gives
 * its quests that folder to work in; an outpost tied to none has a null path, and its quests work in their scratch folder.
 */
export const WorkspaceChoice = Schema.Struct({
  id: WorkspaceId,
  name: Schema.String,
  /** The outpost's folder, or null for an outpost tied to no folder. */
  path: Schema.NullOr(Schema.String),
  /** When the owner pinned this Outpost on the host, or null when unpinned. */
  pinnedAt: Schema.optionalKey(Schema.NullOr(Schema.Number)),
  /** The Realm this Outpost belongs to. */
  realmId: Schema.optionalKey(RealmId),
});
export type WorkspaceChoice = typeof WorkspaceChoice.Type;
