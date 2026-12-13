import { Effect, Schema } from "effect";
import { EffortChoice, HarnessName } from "./harnesses.ts";
import { AccountId } from "./ids.ts";

/**
 * The model a thread runs with, by the identifier its harness takes, such as "claude-opus-5-5" for Claude Code or
 * "gpt-6.1-sol" for Codex; "default" is the harness's own, kept for threads that began before models were always
 * chosen and no longer offered (provider-accounts, Models).
 */
export const ModelChoice = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200));
export type ModelChoice = typeof ModelChoice.Type;

/** One backup Companion a thread falls back to: a harness, its account, a model, and an effort (thread-panel, Backups). */
export const BackupCompanion = Schema.Struct({
  /** The provider account, or null for the harness's own sign-in on this computer. */
  accountId: Schema.NullOr(AccountId),
  effort: EffortChoice,
  harness: HarnessName,
  model: ModelChoice,
});
export type BackupCompanion = typeof BackupCompanion.Type;

/** The most backup Companions a thread, a preset, or the Workshop may hold. */
export const maxBackups = 5;

/** A thread's, a preset's, or the Workshop's backup Companions, in the order a failed turn falls back through them. */
export const BackupCompanions = Schema.Array(BackupCompanion).check(Schema.isMaxLength(maxBackups));

/**
 * A Companion preset, the Workshop's tier that Chronicler picks by how demanding a request is: a Companion (harness, account, model, and effort) and the backup Companions that go with it (companion-presets, quest coordination).
 */
export const Tier = Schema.Struct({
  accountId: Schema.NullOr(AccountId),
  backups: BackupCompanions,
  effort: EffortChoice,
  harness: HarnessName,
  model: ModelChoice,
});
export type Tier = typeof Tier.Type;

/** A preset as stored, where one saved before presets had backups reads with none; requests stay strict, so an older client that sends none is refused. */
export const SavedTier = Tier.mapFields((fields) => ({
  ...fields,
  backups: BackupCompanions.pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
}));

/** The three tiers the Chronicler picks from by how complex a request is; each is optional. */
export const TierName = Schema.Literals(["Light", "Balanced", "Heavy"]);
export type TierName = typeof TierName.Type;

/** A preset's display name, trimmed before it is stored. */
export const PresetName = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(80));

/** Named stacks and display names for built-in tiers whose routing identities stay stable. */
export const CompanionPresets = Schema.Struct({
  custom: Schema.Array(Schema.Struct({ name: PresetName, stack: Tier })),
  tierNames: Schema.Struct({
    Balanced: Schema.optionalKey(PresetName),
    Heavy: Schema.optionalKey(PresetName),
    Light: Schema.optionalKey(PresetName),
  }),
});
export type CompanionPresets = typeof CompanionPresets.Type;

/** Normalizes a preset name for case-insensitive matching. */
export const presetNameKeyOf = (name: string): string => name.trim().toLowerCase();

/** The display label of a built-in tier: its configured name, else the tier's own name. */
export const tierLabelOf = (tierNames: CompanionPresets["tierNames"] | null | undefined, tier: TierName): string =>
  tierNames?.[tier] ?? tier;

const reservedDefaultKey = presetNameKeyOf("Default");

/** Error message shown when a preset or tier uses the reserved name Default. */
export const reservedPresetNameError = "Default is reserved. Choose another name.";

/** Error message shown when two presets share the same normalized name. */
export const duplicatePresetNameError = "That preset name is already in use. Choose another name.";

/** Whether a preset or tier label matches the reserved name Default. */
export const isReservedPresetName = (name: string): boolean => presetNameKeyOf(name) === reservedDefaultKey;

/** Validates a CompanionPresets collection for reserved or duplicate names, returning the reason or null when valid. */
export const companionPresetsErrorOf = (presets: CompanionPresets): string | null => {
  for (const tier of TierName.literals) {
    const label = presets.tierNames[tier];
    if (label !== undefined && isReservedPresetName(label)) return reservedPresetNameError;
  }
  const seen = new Set<string>();
  for (const preset of presets.custom) {
    const key = presetNameKeyOf(preset.name);
    if (isReservedPresetName(preset.name)) return reservedPresetNameError;
    if (seen.has(key)) return duplicatePresetNameError;
    seen.add(key);
  }
  return null;
};
