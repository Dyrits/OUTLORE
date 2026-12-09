import type { Realm, Settings, Tier, TierName } from "@outlore/contracts";
import { Text, View } from "react-native";
import { BackupsEditor } from "../editors/backupsEditor";
import { RunnerPickers } from "../editors/runnerPickers";
import { type Runner, useHarnesses } from "../editors/runners";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Button } from "../ui/button";
import { tierStackOf, withoutTierStackOf, withTierStackOf } from "./realmPresetRules";
import { SettingsCard } from "./settingsParts";
import { tierNames } from "./tierNames";
import { useRealmPresetSave } from "./useRealmPresetSave";

/** The stack a tier's own Companion starts from: the Workshop's for that tier, else the Workshop's default. */
const seededStackOf = (settings: Settings, tier: TierName): Tier =>
  settings.tiers[tier] ?? {
    accountId: null,
    backups: [],
    effort: settings.defaultEffort,
    harness: settings.defaultHarness,
    model: settings.defaultModel,
  };

/** The presets of one Realm: for each tier Chronicler picks from, the Workshop's Companion or one of the Realm's own. */
export function RealmPresetsCard({ client, realm }: { client: ServiceClient; realm: Realm }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { data: harnesses } = useHarnesses(client);
  const { data: settings, error: settingsError } = useServiceQuery(client, { _tag: "ReadSettings" });
  const { error, presets, save, shownPresets } = useRealmPresetSave(client, realm);
  return (
    <SettingsCard
      icon="layers"
      summary="The Companions Chronicler picks from inside this Realm, by the weight of the work"
      title={`Presets of ${realm.name}`}
    >
      {settingsError !== null && <Text style={styles.error}>{settingsError}</Text>}
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {tierNames.map(({ hint, name: tier }) => {
        const stack = tierStackOf(shownPresets, tier);
        // The base of an edit is the latest presets sent, read when the edit is made, not when it was drawn.
        const change = (next: Tier) => save(withTierStackOf(presets(), tier, next));
        const latestStackOf = (shown: Tier) => tierStackOf(presets(), tier) ?? shown;
        return (
          <View key={tier} style={local.tier}>
            <Text style={local.tierName}>{shownPresets?.tierNames[tier] ?? tier}</Text>
            <Text style={styles.muted}>{hint}</Text>
            {stack === null ? (
              <>
                <Text style={styles.muted}>On the Workshop's Companion for this tier.</Text>
                <Button
                  isDisabled={settings === null}
                  isPrimary={false}
                  label={settings === null ? "Reading the settings…" : `Give ${tier} its own Companion`}
                  onPress={() => {
                    if (settings !== null) change(seededStackOf(settings, tier));
                  }}
                />
              </>
            ) : (
              <>
                <RunnerPickers
                  client={client}
                  harnesses={harnesses}
                  isAccountShown={false}
                  isCompact={false}
                  onChange={(runner: Runner) => change({ ...runner, backups: latestStackOf(stack).backups })}
                  value={stack}
                />
                <BackupsEditor
                  backups={stack.backups}
                  harnesses={harnesses}
                  isCompact={false}
                  onChange={(backups) => change({ ...latestStackOf(stack), backups })}
                />
                <Button
                  isPrimary={false}
                  label="Use the Workshop's"
                  onPress={() => save(withoutTierStackOf(presets(), tier))}
                />
              </>
            )}
          </View>
        );
      })}
    </SettingsCard>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  tier: { gap: 8, paddingVertical: 6 },
  tierName: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
}));
