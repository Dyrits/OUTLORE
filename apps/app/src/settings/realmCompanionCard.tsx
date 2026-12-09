import type { BackupCompanion, Realm, Settings, Tier } from "@outlore/contracts";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BackupsEditor } from "../editors/backupsEditor";
import { RunnerPickers } from "../editors/runnerPickers";
import { type Runner, useHarnesses } from "../editors/runners";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Button } from "../ui/button";
import { SettingsRule } from "../ui/settingsRule";
import { SettingsCard } from "./settingsParts";
import { useSentValue } from "./useSentValue";

/** The stack the Set-a-Companion flow starts from: the Workshop's default, as a Realm with none of its own starts. */
const workshopRunnerOf = (settings: Settings): Runner => ({
  accountId: null,
  effort: settings.defaultEffort,
  harness: settings.defaultHarness,
  model: settings.defaultModel,
});

/** The Companion a Realm's quests start on when the owner chooses none, with its backups; kept null they take the Workshop's. */
export function RealmCompanionCard({ client, realm }: { client: ServiceClient; realm: Realm }) {
  const styles = useStyles();
  const { data: harnesses } = useHarnesses(client);
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  const [isSetting, setSetting] = useState(false);
  const [draft, setDraft] = useState<{ backups: ReadonlyArray<BackupCompanion>; runner: Runner } | null>(null);
  const {
    error,
    latest,
    save,
    value: current,
  } = useSentValue(realm.defaultCompanion, (defaultCompanion: Tier | null) =>
    client.request({ _tag: "UpdateRealm", defaultCompanion, realmId: realm.id }),
  );
  // Each edit sends the whole Companion, so its base is the latest sent, read when the edit is made.
  const latestOf = (drawn: Tier) => latest() ?? drawn;
  // The stack the pickers show: the saved one, the owner's draft, or the Workshop default the Set flow seeds from.
  const shown = current ?? draft?.runner ?? (settings === null ? null : workshopRunnerOf(settings));
  return (
    <SettingsCard
      icon="sliders"
      summary="What a quest of this Realm starts on when no Companion is chosen"
      title="Default Companion"
    >
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {current === null && !isSetting && (
        <>
          <Text style={styles.muted}>
            Not set: new quests of {realm.name} start on the Workshop's default Companion.
          </Text>
          <Button
            isDisabled={settings === null}
            isPrimary={false}
            label={settings === null ? "Reading the settings…" : "Set a Companion"}
            onPress={() => {
              if (settings === null) return;
              setSetting(true);
              setDraft({ backups: [], runner: workshopRunnerOf(settings) });
            }}
          />
        </>
      )}
      {shown !== null && (isSetting || current !== null) && (
        <View style={local.stack}>
          <RunnerPickers
            client={client}
            harnesses={harnesses}
            isAccountShown={false}
            isCompact={false}
            onChange={(runner) =>
              current === null
                ? setDraft({ backups: draft?.backups ?? [], runner })
                : save({ ...runner, backups: latestOf(current).backups })
            }
            value={shown}
          />
          <BackupsEditor
            backups={current === null ? (draft?.backups ?? []) : current.backups}
            harnesses={harnesses}
            isCompact={false}
            onChange={(backups) =>
              current === null ? setDraft({ backups, runner: shown }) : save({ ...latestOf(current), backups })
            }
          />
          {current === null ? (
            <View style={local.actions}>
              <Button
                label="Save the Companion"
                onPress={() => {
                  save({ ...shown, backups: draft?.backups ?? [] });
                  setSetting(false);
                }}
              />
              <Button isPrimary={false} label="Cancel" onPress={() => setSetting(false)} />
            </View>
          ) : (
            <View style={local.actions}>
              <Button isPrimary={false} label="Take it away" onPress={() => save(null)} />
            </View>
          )}
        </View>
      )}
      {current !== null && (
        <>
          <SettingsRule />
          <Text style={styles.muted}>
            Work of this Realm that no preset fits starts here, and carries on through the backups when a turn fails.
          </Text>
        </>
      )}
    </SettingsCard>
  );
}

const local = StyleSheet.create({
  actions: { flexDirection: "row", gap: 12 },
  stack: { gap: 12 },
});
