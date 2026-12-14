import { Schema } from "effect";
import { ModelChoice, maxBackups } from "./companions.ts";
import { EffortChoice, HarnessName } from "./harnesses.ts";
import { AccountId, MissionId, RealmId, RitualId, ThreadId, WorkspaceId } from "./ids.ts";
import { NewOutpostAppearance } from "./outpostRequests.ts";
import { RequestId } from "./records.ts";
import { RitualRunState, RitualSchedule } from "./ritualSchedules.ts";
import { MessageText, NameText } from "./texts.ts";

// Rituals: an instruction run on a schedule, an entity of its outpost beside the quests, with Companions to fall back on
// (rituals). Each run opens an errand beneath the Ritual, and its conversation is the run history.

/** One Companion a Ritual runs on: a harness, its account, a model, and an effort. */
export const RitualCompanion = Schema.Struct({
  /** The provider account, or null for the harness's own sign-in on this computer. */
  accountId: Schema.NullOr(AccountId),
  effort: EffortChoice,
  harness: HarnessName,
  model: ModelChoice,
});
export type RitualCompanion = typeof RitualCompanion.Type;

/**
 * The structural actions a Ritual's reviewed scope can let its runs take without asking (CHG-0208): acting on one
 * quest, or changing one setting. Commands need no scope: inside the sandbox they run unasked.
 */
export const RitualScopeOperation = Schema.Literals(["Stop", "Done", "Archive", "Rename", "ChangeSetting"]);
export type RitualScopeOperation = typeof RitualScopeOperation.Type;

/**
 * One action a Ritual's runs may take unasked: the operation, its exact target (a quest's id or title, or a setting's
 * name), and its exact new value (the new title, or the setting's value as JSON) where the operation has one.
 */
export const RitualScopeEntry = Schema.Struct({
  operation: RitualScopeOperation,
  payload: Schema.NullOr(Schema.String.check(Schema.isMaxLength(2000))),
  target: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200)),
});
export type RitualScopeEntry = typeof RitualScopeEntry.Type;

/** A Ritual's reviewed scope: empty by default, set and revoked by the owner in the Ritual's form. */
export const RitualScope = Schema.Array(RitualScopeEntry).check(Schema.isMaxLength(20));
export type RitualScope = typeof RitualScope.Type;

/** The Companions tried in order after the primary one fails a run. */
const Fallbacks = Schema.Array(RitualCompanion).check(Schema.isMaxLength(maxBackups));

/** A Ritual with everything its form edits. */
export const Ritual = Schema.Struct({
  fallbacks: Fallbacks,
  id: RitualId,
  instruction: MessageText,
  isOn: Schema.Boolean,
  /** Whether the outpost it runs in is archived, which keeps it off until the outpost is restored. */
  isOutpostArchived: Schema.Boolean,
  lastRunAt: Schema.NullOr(Schema.Number),
  lastRunState: Schema.NullOr(RitualRunState),
  missionId: MissionId,
  nextRunAt: Schema.NullOr(Schema.Number),
  /** The quest the Ritual was made from, whose outpost it took, or null; a link, nothing else inherited. */
  originMissionId: Schema.NullOr(MissionId),
  primary: RitualCompanion,
  schedule: RitualSchedule,
  /** What its runs may do unasked beyond the sandbox; empty unless the owner set it. */
  scope: RitualScope,
  /** The quest's top thread: the Ritual's conversation, where its run history lands. */
  threadId: ThreadId,
  title: NameText,
});
export type Ritual = typeof Ritual.Type;

/** Creates a Ritual and the mission that holds it; nothing runs until it is due or run by hand. */
export const CreateRitual = Schema.TaggedStruct("CreateRitual", {
  fallbacks: Fallbacks,
  instruction: MessageText,
  /** The origin quest, when the Ritual is made from one; its outpost and workspace are then taken from it. */
  originMissionId: Schema.optionalKey(MissionId),
  /** The name for a folder that is not an outpost yet, as when starting a quest. */
  outpost: Schema.optionalKey(NewOutpostAppearance),
  /**
   * The Outpost to make the Ritual in, by id, when its channel pressed "+ New Ritual" and it is tied to no folder, so
   * no path names it. Its own Realm then applies; an origin quest still takes over.
   */
  outpostId: Schema.optionalKey(WorkspaceId),
  primary: RitualCompanion,
  /** The Realm of a Ritual with no origin quest and no Outpost; left out, as an older client does, it is the default Realm. */
  realmId: Schema.optionalKey(RealmId),
  requestId: RequestId,
  schedule: RitualSchedule,
  /** The owner's reviewed scope; left out, it is empty. */
  scope: Schema.optionalKey(RitualScope),
  title: NameText,
  /** An existing folder, or null for the quest's scratch folder; ignored when an origin quest is given. */
  workspacePath: Schema.NullOr(Schema.String),
});
/** Replaces a Ritual's fields; a change applies to the next run. */
export const UpdateRitual = Schema.TaggedStruct("UpdateRitual", {
  fallbacks: Fallbacks,
  instruction: MessageText,
  isOn: Schema.Boolean,
  primary: RitualCompanion,
  ritualId: RitualId,
  schedule: RitualSchedule,
  /** The owner's reviewed scope, replacing the current one; left out, it is kept; empty revokes it. */
  scope: Schema.optionalKey(RitualScope),
  title: NameText,
});
/** Runs a Ritual now, whatever its schedule and switch. */
export const RunRitual = Schema.TaggedStruct("RunRitual", { ritualId: RitualId });
/** Deletes the Ritual with its runs and their history, permanently. */
export const DeleteRitual = Schema.TaggedStruct("DeleteRitual", { ritualId: RitualId });
/** Lists every Ritual, the latest first, or only a Realm's: those of its Outposts and its Borderlands; the quest lists keep them until asked to include them. */
export const ListRituals = Schema.TaggedStruct("ListRituals", {
  realmId: Schema.optionalKey(Schema.NullOr(RealmId)),
});
/** Reads the Ritual of a quest, or null when it is not a Ritual's. */
export const ReadRitual = Schema.TaggedStruct("ReadRitual", { missionId: MissionId });

/** A created Ritual's identifiers. */
export const CreateRitualResult = Schema.Struct({ missionId: MissionId, ritualId: RitualId, threadId: ThreadId });
export type CreateRitualResult = typeof CreateRitualResult.Type;
