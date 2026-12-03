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

/** The first name from a tier's own that no preset carries and no other tier is called. */
const freeNameOf = (presets: CompanionPresets, tier: TierName, users: ReadonlyArray<TierName>) => {
  const labels = tierNames.filter(({ name }) => !users.includes(name)).map(({ name }) => tierLabelOf(presets, name));
  const taken = new Set([...presets.custom.map((preset) => preset.name), ...labels].map(nameKeyOf));
  let name: string = tier;
  for (let suffix = 2; taken.has(nameKeyOf(name)); suffix += 1) name = `${tier} ${suffix}`;
  return name;
};

/** The presets with none left under a tier's own name, which that tier would resolve: one other tiers use is renamed for them. */
const withOwnNameFreedOf = (presets: CompanionPresets, tier: TierName): CompanionPresets => {
  const isUnderOwnName = (name: string) => nameKeyOf(name) === nameKeyOf(tier);
  const resolved = presets.custom.find((preset) => isUnderOwnName(preset.name));
  if (resolved === undefined) return presets;
  const users = tierNames
    .map(({ name }) => name)
    .filter((other) => other !== tier && isNamedFor(resolved.name, presets, other));
  const [firstUser] = users;
  const name = firstUser === undefined ? null : freeNameOf(presets, firstUser, users);
  return {
    custom: presets.custom.flatMap((preset) => {
      if (!isUnderOwnName(preset.name)) return [preset];
      return preset === resolved && name !== null ? [{ name, stack: preset.stack }] : [];
    }),
    tierNames: { ...presets.tierNames, ...Object.fromEntries(users.map((user) => [user, name])) },
  };
};

/** The presets with a tier back on the Workshop's Companion; a preset another tier still uses stays, renamed if need be. */
export const withoutTierStackOf = (presets: CompanionPresets | null, tier: TierName): CompanionPresets => {
  const held = presets ?? noPresets;
  const { [tier]: _left, ...keptNames } = held.tierNames;
  const remaining = { custom: held.custom, tierNames: keptNames };
  const isUsedElsewhere = (name: string) =>
    tierNames.some(({ name: other }) => other !== tier && isNamedFor(name, remaining, other));
  const custom = held.custom.filter((preset) => !isNamedFor(preset.name, held, tier) || isUsedElsewhere(preset.name));
  return withOwnNameFreedOf({ custom, tierNames: keptNames }, tier);
};
