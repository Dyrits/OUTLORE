import { Schema } from "effect";
import { MissionId, RealmId, RitualId, WorkspaceId } from "./ids.ts";
import { NameText } from "./texts.ts";
import { WorkspaceChoice } from "./workspaces.ts";

/** The name chosen for a recovered outpost. */
export const OutpostAppearance = Schema.Struct({ name: Schema.String });
export type OutpostAppearance = typeof OutpostAppearance.Type;

/**
 * The name a folder takes when it becomes an outpost: required, one to eighty characters.
 * OutpostAppearance itself keeps an unconstrained name, for outposts as they are stored and shown.
 */
export const NewOutpostAppearance = Schema.Struct({ name: NameText });
export type NewOutpostAppearance = typeof NewOutpostAppearance.Type;

/** A quest's authoritative parent placement when an ending commits. */
export const QuestPlacement = Schema.Struct({
  workspaceId: Schema.NullOr(WorkspaceId),
  workspaceName: Schema.NullOr(Schema.String),
});
export type QuestPlacement = typeof QuestPlacement.Type;

/** An active quest the owner can choose to move to the Borderlands instead of archiving it with its outpost. */
export const OutpostArchiveQuest = Schema.Struct({ id: MissionId, isWorking: Schema.Boolean, title: Schema.String });
export type OutpostArchiveQuest = typeof OutpostArchiveQuest.Type;

/** A Ritual of the outpost, which an archive switches off and keeps. */
export const OutpostArchiveRitual = Schema.Struct({ id: RitualId, isOn: Schema.Boolean, title: Schema.String });
export type OutpostArchiveRitual = typeof OutpostArchiveRitual.Type;

/** An outpost's archive state and the exact contents a confirmation covers. */
export const OutpostArchivePreview = Schema.Struct({
  archivedAt: Schema.NullOr(Schema.Number),
  loreCount: Schema.Int,
  outpost: WorkspaceChoice,
  /** Every quest of the outpost, archived earlier or not; Rituals' quests are not among them. */
  questCount: Schema.Int,
  /** The quests an archive would still end: the owner may move any that is not at work to the Borderlands. */
  quests: Schema.Array(OutpostArchiveQuest),
  rituals: Schema.Array(OutpostArchiveRitual),
  snapshot: Schema.String,
  workingCount: Schema.Int,
});
export type OutpostArchivePreview = typeof OutpostArchivePreview.Type;

/**
 * Makes an outpost, asking before a duplicate active name is accepted. With `shouldAnswerOutcome`, the host checks and
 * makes it in one transaction and answers an `OutpostCreation`; without it (an earlier app), it answers null and refuses
 * a duplicate name with an error, as before (CHG-0317).
 */
export const CreateOutpost = Schema.TaggedStruct("CreateOutpost", {
  ...OutpostAppearance.fields,
  allowDuplicateName: Schema.optional(Schema.Boolean),
  path: Schema.NullOr(Schema.String),
  /** The Realm this Outpost belongs to; absent uses the host's default active Realm. */
  realmId: Schema.optionalKey(RealmId),
  shouldAnswerOutcome: Schema.optional(Schema.Boolean),
});
/** Creates a repository under a chosen parent and attaches it to an outpost. */
export const CreateRepositoryOutpost = Schema.TaggedStruct("CreateRepositoryOutpost", {
  allowDuplicateName: Schema.Boolean,
  name: NameText,
  parent: Schema.String,
  /** The Realm this Outpost belongs to; absent uses the host's default active Realm. */
  realmId: Schema.optionalKey(RealmId),
  source: Schema.Union([
    Schema.TaggedStruct("Project", {}),
    Schema.TaggedStruct("GitUrl", { url: Schema.String }),
    Schema.TaggedStruct("GitHub", { repository: Schema.String }),
  ]),
});
/** Renames an outpost without treating its name as its identity. */
export const RenameOutpost = Schema.TaggedStruct("RenameOutpost", {
  allowDuplicateName: Schema.optional(Schema.Boolean),
  name: NameText,
  workspaceId: WorkspaceId,
});
/**
 * Puts the listed outposts in this order in the sidebar. The Realm sidebar no longer sends it (it orders pinned Outposts
 * first, then the most recent), but an earlier paired app still does when the owner drags one past another, so the host
 * keeps answering it. Outposts left out keep their place after those listed; an archived or unknown outpost is refused.
 */
export const ReorderOutposts = Schema.TaggedStruct("ReorderOutposts", { workspaceIds: Schema.Array(WorkspaceId) });
/** Previews the quests, lore and working threads covered by an outpost archive. */
export const PreviewOutpostArchive = Schema.TaggedStruct("PreviewOutpostArchive", { workspaceId: WorkspaceId });
/**
 * Archives an outpost only when its confirmed contents are unchanged: the quests named in `movedQuestIds` go to the
 * Borderlands with their trees, the others are archived with the outpost, and its Rituals are switched off.
 */
export const ArchiveOutpost = Schema.TaggedStruct("ArchiveOutpost", {
  movedQuestIds: Schema.optional(Schema.Array(MissionId)),
  snapshot: Schema.String,
  workspaceId: WorkspaceId,
});
/** Lists archived outposts, including empty ones, for recovery. */
export const ListArchivedOutposts = Schema.TaggedStruct("ListArchivedOutposts", {});
/** Finds an archived outpost by the chosen folder's resolved path. */
export const FindArchivedOutpost = Schema.TaggedStruct("FindArchivedOutpost", { path: Schema.String });
/** Restores an outpost or starts it afresh with old quests kept archived and recoverably deleted outpost lore. */
export const RestoreOutpost = Schema.TaggedStruct("RestoreOutpost", {
  allowDuplicateName: Schema.optional(Schema.Boolean),
  appearance: Schema.NullOr(OutpostAppearance),
  shouldStartAfresh: Schema.Boolean,
  snapshot: Schema.String,
  workspaceId: WorkspaceId,
});

/**
 * What one outpost creation came to (CHG-0317): made (or the folder's active outpost, left as it is); the folder's archived
 * outpost, offered for recovery and never made a second time; or a name another active outpost carries, made only once
 * the owner confirms it with `allowDuplicateName`. A folder whose outpost is in another Realm than asked is refused
 * (CHG-0910).
 */
export const OutpostCreation = Schema.Union([
  Schema.TaggedStruct("Created", {}),
  Schema.TaggedStruct("ArchivedMatch", { archived: OutpostArchivePreview }),
  Schema.TaggedStruct("NameTaken", { name: Schema.String }),
]);
export type OutpostCreation = typeof OutpostCreation.Type;

/** Outpost lifecycle requests kept together at the transport boundary. */
export const outpostRequests = [
  CreateOutpost,
  CreateRepositoryOutpost,
  RenameOutpost,
  ReorderOutposts,
  PreviewOutpostArchive,
  ArchiveOutpost,
  ListArchivedOutposts,
  FindArchivedOutpost,
  RestoreOutpost,
] as const;
/** The wire result of each outpost lifecycle request. */
export const outpostResults = {
  ArchiveOutpost: Schema.Null,
  // Null for an earlier app's request, which does not ask for the outcome, and from an earlier host, which ignores the ask.
  CreateOutpost: Schema.NullOr(OutpostCreation),
  CreateRepositoryOutpost: OutpostCreation,
  FindArchivedOutpost: Schema.NullOr(OutpostArchivePreview),
  ListArchivedOutposts: Schema.Array(OutpostArchivePreview),
  PreviewOutpostArchive: OutpostArchivePreview,
  RenameOutpost: Schema.Null,
  ReorderOutposts: Schema.Null,
  RestoreOutpost: Schema.Null,
};
