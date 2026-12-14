import {
  type CompanionPresets,
  presetNameKeyOf,
  type RealmId,
  type Settings,
  type TierName,
  tierLabelOf,
} from "@outlore/contracts";
import { Effect } from "effect";
import { readSettings } from "../core/index.ts";
import { readRealm } from "./realms.ts";

// The Companions a Realm brings (realm-workspaces, Realms): its default Companion for the quests the owner did not choose a
// Companion for, and its presets for the tiers Chronicler picks from.

/** The default Companion of a Realm with its backups, or null when the Realm has none or does not exist. */
export const readRealmRunner = Effect.fnUntraced(function* (realmId: RealmId) {
  const realm = yield* readRealm(realmId);
  return realm?.defaultCompanion ?? null;
});

/**
 * The tiers Chronicler picks from inside a Realm: a preset of the Realm named for a tier, by the tier's own name or the
 * name the Realm gave it, replaces the Workshop's stack for that tier there; every other tier is the Workshop's.
 */
export const tiersInRealm = (tiers: Settings["tiers"], presets: CompanionPresets | null): Settings["tiers"] => {
  if (presets === null) return tiers;
  const stackOf = (name: TierName) => {
    const label = presetNameKeyOf(tierLabelOf(presets.tierNames, name));
    return presets.custom.find((preset) => presetNameKeyOf(preset.name) === label)?.stack ?? tiers[name];
  };
  return { Balanced: stackOf("Balanced"), Heavy: stackOf("Heavy"), Light: stackOf("Light") };
};

/** The Workshop's settings with the tiers of the Realm, for what Chronicler starts in it. */
export const readSettingsInRealm = Effect.fnUntraced(function* (realmId: RealmId) {
  const settings = yield* readSettings;
  const realm = yield* readRealm(realmId);
  return { ...settings, tiers: tiersInRealm(settings.tiers, realm?.presets ?? null) } satisfies Settings;
});
