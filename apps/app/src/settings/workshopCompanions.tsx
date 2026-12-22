import { type Tier, tierLabelOf } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { PresetChainEditor } from "../editors/presetChainEditor";
import { PresetChooser } from "../editors/presetChooser";
import { ownValue } from "../editors/presetDrafts";
import { type PresetEntry, panelLayoutOf } from "../editors/presetEntries";
import { addLockKey, sendPresetEdit } from "../editors/presetSession";
import { useHarnesses } from "../editors/runners";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useCompanionStyles } from "./companionStyles";
import { DraftPreset } from "./draftPreset";
import { PresetActions } from "./presetActions";
import { tierNames } from "./tierNames";
import { draftSeedOf, useWorkshopSession, workshopSession } from "./workshopDraft";
import { customFocusOf, type WorkshopFocus } from "./workshopTabs";

/** The Workshop's Companions panel opens on the default stack or the selected preset. */
export function WorkshopCompanions({ client }: { client: ServiceClient }) {
  const styles = useStyles();
  const companionStyles = useCompanionStyles();
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  const { data: harnesses } = useHarnesses(client);
  const session = useWorkshopSession();
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  workshopSession.bind({ applied: null, send: sendPresetEdit(client) });
  if (settings === null) return <Text style={companionStyles.note}>Reading the settings…</Text>;
  const defaults = {
    accountId: null,
    effort: settings.defaultEffort,
    harness: settings.defaultHarness,
    model: settings.defaultModel,
  };
  const custom = settings.companionPresets?.custom ?? [];
  const presets = [
    ...tierNames.map(({ hint, name }) => ({
      focus: name as WorkshopFocus,
      hint: `${hint} The assistant picks it for work of this weight.`,
      name: tierLabelOf(settings.companionPresets?.tierNames, name),
      save: (stack: Tier) =>
        workshopSession.track(name, () =>
          client.request({ _tag: "ChangeSettings", change: { tiers: { [name]: stack } } }),
        ),
      stack: settings.tiers[name],
    })),
    ...custom.map(({ name, stack }) => {
      const focus = customFocusOf(name);
      return {
        focus: focus as WorkshopFocus,
        hint: null,
        name,
        save: (next: typeof stack) => workshopSession.overwrite(focus, name, next),
        stack,
      };
    }),
  ];
  const defaultStack = { ...defaults, backups: settings.backups };
  const drafts = workshopSession.liveDrafts((key) =>
    key === "Default" ? defaultStack : (presets.find((candidate) => candidate.focus === key)?.stack ?? null),
  );
  const selected = session.selected;
  const preset = presets.find((candidate) => candidate.focus === selected);
  const draft = session.isAdding ? session.addDraft : null;
  const isDraft = draft !== null;
  const stack = preset?.stack ?? null;
  const saveStack = (next: Tier) => {
    setError(null);
    preset?.save(next).catch((reason) => setError(messageOf(reason)));
  };
  const isSplit = panelLayoutOf(width) === "split";
  const rows = [{ focus: "Default" as WorkshopFocus, hint: null, name: "Default", stack: defaultStack }, ...presets];
  const entries: ReadonlyArray<PresetEntry> = rows.map((row) => ({
    id: row.focus,
    isChosen: !isDraft && row.focus === selected,
    preset: { backups: row.stack?.backups ?? [], name: row.name, runner: row.stack ?? defaults },
  }));
  const notes = Object.fromEntries(
    rows.filter((row) => row.stack === null).map((row) => [row.focus, "Not set: starts on the default Companion"]),
  );
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[companionStyles.panel, isSplit && companionStyles.split]}
    >
      <View style={isSplit ? companionStyles.nav : companionStyles.navStacked}>
        <PresetChooser
          drafts={drafts}
          entries={entries}
          harnesses={harnesses}
          isAdding={isDraft}
          isChainListed={true}
          notes={notes}
          onAdd={() => workshopSession.startAdd(draftSeedOf({ defaultStack, defaults, drafts, selected, stack }))}
          onPreset={(_chosen, id) => {
            const row = rows.find((candidate) => candidate.focus === id);
            if (row !== undefined) workshopSession.select(row.focus);
          }}
        />
      </View>
      <View style={companionStyles.details}>
        {draft !== null ? (
          <DraftPreset client={client} draft={draft} isSaving={workshopSession.isSaving(addLockKey)} />
        ) : selected === "Default" || preset === undefined ? (
          <View key="default" style={companionStyles.tier}>
            <Text style={companionStyles.note}>
              The Companion a quest starts on when no preset applies, then the backups it carries on with when a turn
              fails, as when a usage limit is reached.
            </Text>
            <PresetChainEditor
              client={client}
              harnesses={harnesses}
              initial={ownValue(drafts, "Default")}
              isPrimaryAccountShown={false}
              isSaving={workshopSession.isSaving("Default")}
              name="Default"
              onDraft={(next) => workshopSession.keep("Default", defaultStack, next)}
              onSave={(next) =>
                workshopSession.track("Default", () =>
                  client.request({
                    _tag: "ChangeSettings",
                    change: {
                      backups: next.backups,
                      defaultEffort: next.effort,
                      defaultHarness: next.harness,
                      defaultModel: next.model,
                    },
                  }),
                )
              }
              stack={defaultStack}
            />
          </View>
        ) : (
          <View key={preset.focus} style={companionStyles.tier}>
            {preset.hint !== null && <Text style={companionStyles.note}>{preset.hint}</Text>}
            {stack === null ? (
              <>
                <Text style={companionStyles.note}>Not set: this work starts on the default Companion.</Text>
                <Pressable accessibilityRole="button" onPress={() => saveStack({ ...defaults, backups: [] })}>
                  <Text style={styles.link}>Set a Companion</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={companionStyles.note}>
                  {`Work started on ${preset.name} carries on with the first backup when a turn fails. Choosing ${preset.name} for a quest puts the whole chain in place.`}
                </Text>
                <PresetChainEditor
                  client={client}
                  harnesses={harnesses}
                  initial={ownValue(drafts, preset.focus)}
                  isSaving={workshopSession.isSaving(preset.focus)}
                  name={preset.name}
                  onDraft={(next) => workshopSession.keep(preset.focus, stack, next)}
                  onSave={preset.save}
                  onSaveAs={(name, next) => workshopSession.saveAs(name, next, preset.focus)}
                  stack={stack}
                />
                <PresetActions focus={preset.focus} key={preset.name} name={preset.name} />
              </>
            )}
          </View>
        )}
        {error !== null && <Text style={companionStyles.error}>{error}</Text>}
      </View>
    </View>
  );
}
