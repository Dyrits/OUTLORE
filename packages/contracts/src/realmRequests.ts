import { Schema } from "effect";
import { CompanionPresets, Tier } from "./companions.ts";
import { RealmId, WorkspaceId } from "./ids.ts";
import {
  ErrandMatch,
  Realm,
  RealmActivity,
  RealmCrest,
  RealmDeletePreview,
  RealmLook,
  RealmName,
  RealmTheme,
  RealmWatchView,
} from "./realms.ts";
import { StatusRow } from "./statusRows.ts";
import { MissionState } from "./suggestions.ts";

// Requests for top-level Realm workspaces, host-side Pins, and Realm activity (realm-workspaces, Batch 2).

/** Lists active Realms on this host in their display order. */
export const ListRealms = Schema.TaggedStruct("ListRealms", {});

/** Lists archived Realms on this host, newest archived first. */
export const ListArchivedRealms = Schema.TaggedStruct("ListArchivedRealms", {});

/** Creates a new Realm on this host with a unique name, Crest, theme, and Look. */
export const CreateRealm = Schema.TaggedStruct("CreateRealm", {
  crest: RealmCrest,
  look: RealmLook,
  name: RealmName,
  theme: RealmTheme,
});

/** Updates a Realm's name, Crest, theme, Look, default Companion, or presets. */
export const UpdateRealm = Schema.TaggedStruct("UpdateRealm", {
  crest: Schema.optionalKey(RealmCrest),
  defaultCompanion: Schema.optionalKey(Schema.NullOr(Tier)),
  look: Schema.optionalKey(RealmLook),
  name: Schema.optionalKey(RealmName),
  presets: Schema.optionalKey(Schema.NullOr(CompanionPresets)),
  realmId: RealmId,
  /** True to change nothing unless the Realm still has the seeded theme and Look, as a one-time adoption must. */
  shouldRequireSeededAppearance: Schema.optionalKey(Schema.Boolean),
  theme: Schema.optionalKey(RealmTheme),
});

/** Reorders active Realms on this host: the ids given come first, and any active Realm left out follows in its current order. */
export const ReorderRealms = Schema.TaggedStruct("ReorderRealms", {
  realmIds: Schema.Array(RealmId),
});

/** Counts the Outposts, quests, and lore entries a Realm holds before deleting it. */
export const PreviewRealmDelete = Schema.TaggedStruct("PreviewRealmDelete", {
  realmId: RealmId,
});

/** Deletes a Realm that holds nothing at once, or archives one that holds anything so it can be restored whole; refuses the last active Realm. */
export const DeleteRealm = Schema.TaggedStruct("DeleteRealm", {
  /** The counts the owner confirmed: a Realm that holds other counts now is left alone, as an ending's snapshot does; omitted by older clients, which skip the check. */
  counts: Schema.optionalKey(RealmDeletePreview),
  realmId: RealmId,
});

/** Restores an archived Realm with the Outposts and quests archived with it, under a new name when its own is taken. */
export const RestoreRealm = Schema.TaggedStruct("RestoreRealm", {
  name: Schema.optionalKey(RealmName),
  realmId: RealmId,
});

/** Permanently erases an archived Realm and its archived content (second explicit step after archive). */
export const EraseRealm = Schema.TaggedStruct("EraseRealm", {
  /** When the archive the owner saw was made: an erase asked of another archive of the Realm is refused. */
  archivedAt: Schema.Number,
  realmId: RealmId,
});

/** Pins or unpins an Outpost on the host so it appears first on the Outposts line on every device. */
export const PinOutpost = Schema.TaggedStruct("PinOutpost", {
  isPinned: Schema.Boolean,
  outpostId: WorkspaceId,
});

/** Reads the Needs you and Running rows for one Realm's sidebar. */
export const ReadRealmActivity = Schema.TaggedStruct("ReadRealmActivity", {
  realmId: RealmId,
});

/** Reads one Realm's quests and errands whose shown status is in `statuses`, for the Status view. */
export const ReadStatusRows = Schema.TaggedStruct("ReadStatusRows", {
  realmId: RealmId,
  statuses: Schema.Array(MissionState),
});

/** Finds the errands of a Realm's open and done quests whose title holds the text, for Quick open. */
export const SearchErrands = Schema.TaggedStruct("SearchErrands", {
  realmId: RealmId,
  /** Matched against errand titles, ignoring case; blank matches nothing. */
  search: Schema.String,
});

/**
 * Turns the session that asks into a watch session (realm-workspaces, Batch 5, ADR 0034): it is answered with every
 * active Realm's card and needs-you count, then sent only RealmWatch frames when that differs, and may ask nothing else.
 */
export const WatchRealms = Schema.TaggedStruct("WatchRealms", {});

/** Every Realm and Pin request, spread into the main Request union. */
export const realmRequests = [
  ListRealms,
  ListArchivedRealms,
  CreateRealm,
  UpdateRealm,
  ReorderRealms,
  PreviewRealmDelete,
  DeleteRealm,
  RestoreRealm,
  EraseRealm,
  PinOutpost,
  ReadRealmActivity,
  ReadStatusRows,
  SearchErrands,
  WatchRealms,
] as const;

/** Result schemas for every Realm and Pin request, spread into Results. */
export const realmResults = {
  CreateRealm: Realm,
  DeleteRealm: Schema.Null,
  EraseRealm: Schema.Null,
  ListArchivedRealms: Schema.Array(Realm),
  ListRealms: Schema.Array(Realm),
  PinOutpost: Schema.Null,
  PreviewRealmDelete: RealmDeletePreview,
  ReadRealmActivity: RealmActivity,
  ReadStatusRows: Schema.Array(StatusRow),
  ReorderRealms: Schema.Null,
  RestoreRealm: Realm,
  SearchErrands: Schema.Array(ErrandMatch),
  UpdateRealm: Realm,
  WatchRealms: RealmWatchView,
} as const;
