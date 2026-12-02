import type { CompanionPresets, Tier, TierName } from "@outlore/contracts";
import { tierNames } from "./tierNames";

// The Realm's Companion presets' pure side (realm-workspaces, What belongs to a Realm), matching the service: a preset of the Realm named for a tier, by the tier's own name or the name the Realm gave it, replaces the Workshop's stack for that tier there, and every other tier is the Workshop's.

const nameKeyOf = (name: string) => name.trim().toLowerCase();

const noPresets: CompanionPresets = { custom: [], tierNames: {} };

/** The name a Realm's preset must carry to be the tier's: the one the Realm gave the tier, else the tier's own. */
const tierLabelOf = (presets: CompanionPresets, tier: TierName) => presets.tierNames[tier] ?? tier;

const isNamedFor = (name: string, presets: CompanionPresets, tier: TierName) =>
  nameKeyOf(name) === nameKeyOf(tierLabelOf(presets, tier));

/** The Companion a Realm brings to a tier, or null when the tier is the Workshop's there. */
export const tierStackOf = (presets: CompanionPresets | null, tier: TierName): Tier | null => {
  const held = presets ?? noPresets;
  return held.custom.find((preset) => isNamedFor(preset.name, held, tier))?.stack ?? null;
};

/** The presets with a tier given its own Companion in the Realm, every other preset untouched. */
export const withTierStackOf = (presets: CompanionPresets | null, tier: TierName, stack: Tier): CompanionPresets => {
  const held = presets ?? noPresets;
  const isHeld = tierStackOf(held, tier) !== null;
  const custom = isHeld
    ? held.custom.map((preset) => (isNamedFor(preset.name, held, tier) ? { name: preset.name, stack } : preset))
    : [...held.custom, { name: tierLabelOf(held, tier), stack }];
  return { custom, tierNames: held.tierNames };
};

/** The presets with a tier back on the Workshop's Companion; a preset another tier still uses stays. */
export const withoutTierStackOf = (presets: CompanionPresets | null, tier: TierName): CompanionPresets => {
  const held = presets ?? noPresets;
  const { [tier]: _left, ...keptNames } = held.tierNames;
  const remaining = { custom: held.custom, tierNames: keptNames };
  const isUsedElsewhere = (name: string) =>
    tierNames.some(({ name: other }) => other !== tier && isNamedFor(name, remaining, other));
  return {
    custom: held.custom.filter((preset) => !isNamedFor(preset.name, held, tier) || isUsedElsewhere(preset.name)),
    tierNames: keptNames,
  };
};
