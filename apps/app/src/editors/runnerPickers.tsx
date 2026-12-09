import type { AccountId, EffortChoice, HarnessList, ModelChoice } from "@outlore/contracts";
import type { ComponentProps, ReactElement } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { effortName, modelLabelOf } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { Choice, Menu } from "../ui/pickers";
import { Steps } from "../ui/steps";
import { harnessNames } from "./accountModels";
import { CompanionBody } from "./companionBody";
import { CompanionPanel, CompanionPicker } from "./companionPicker";
import type { PresetChoice } from "./presets";
import type { Runner } from "./runner";
import { useRunnerPicker } from "./useRunnerPicker";

/**
 * Pickers for a runner: harness, account when the harness has more than one, model, and effort. Choosing
 * another harness takes its own sign-in and default model, as the service does when they are left out.
 */
export function RunnerPickers({
  client,
  dockRank,
  extra,
  harnesses,
  isAccountShown = true,
  isCompact,
  isFullPanel = false,
  isChronicler = false,
  isPanel = false,
  isTabOpen = false,
  onChange,
  onDismiss,
  onOpenTab,
  panel,
  presetChoice,
  trigger,
  value,
}: {
  /** Asks the provider for a model's effort levels when its model list does not give them (OpenCode); without it, none are offered there. */
  client?: ServiceClient;
  /** Which Companion button the window's Companion tab shows when none was pressed: the lowest rank, else the latest. */
  dockRank?: number;
  /** The Companions tab's fold for what belongs to the thread alone; see `CompanionPickerProps`. */
  extra?: ReactElement;
  harnesses: HarnessList | null;
  /** Whether the account can be chosen; Settings' defaults have none. */
  isAccountShown?: boolean;
  /** Compact underlined words, as in a composer; named fields otherwise. */
  isCompact: boolean;
  /** Chronicler's own Companion: the Companions tab marks it with ✦. */
  isChronicler?: boolean;
  /** The picker's own content, as drawn in a fold of the Companions tab; `isCompact` is then ignored. */
  isPanel?: boolean;
  /** Shows the full Companions panel inside a conversation pane. */
  isFullPanel?: boolean;
  /** Whether the pane's Companions tab is shown, so the runner button is selected. */
  isTabOpen?: boolean;
  /** Runs when the narrow overlay closes by its button, backdrop, or native dismiss. */
  onDismiss?: (() => void) | undefined;
  onOpenTab?: (() => void) | undefined;
  onChange: (runner: Runner) => void;
  /** The Companions tab's own content in place of its folds; see `CompanionPickerProps`. */
  panel?: ReactElement;
  /** The presets the Companions tab offers in a card above the Companion; see `CompanionPickerProps`. */
  presetChoice?: PresetChoice | null;
  /** Another control in place of a composer's runner button; see `CompanionPicker`. */
  trigger?: ComponentProps<typeof CompanionPicker>["trigger"];
  value: Runner;
}) {
  const styles = useStyles();
  const {
    accountLabel,
    accountOptions,
    chooseHarness,
    chooseModel,
    effortOptions,
    harnessLabel,
    isAccountChosen,
    isEffortChosen,
    modelOptions,
    models,
    picker,
  } = useRunnerPicker({ client, harnesses, isAccountShown, onChange, presetChoice, value });
  if (isCompact || isPanel || isFullPanel) {
    // In a fold of the Companions tab, the picker's own content; in a composer, one button for the whole runner,
    // which opens that tab with harness tabs, a model search, and effort.
    if (isPanel) return <CompanionBody {...picker} />;
    const content = {
      ...picker,
      ...(extra === undefined ? {} : { extra }),
      ...(panel === undefined ? {} : { panel }),
      ...(isChronicler ? { isChronicler } : {}),
    };
    if (isFullPanel) return <CompanionPanel {...content} />;
    return (
      <CompanionPicker
        {...(dockRank === undefined ? {} : { rank: dockRank })}
        isTabOpen={isTabOpen}
        onDismiss={onDismiss}
        onOpenTab={onOpenTab}
        {...(trigger === undefined ? {} : { trigger })}
        {...content}
      />
    );
  }
  // In a form, each picker is a named field; effort is an ordered scale, so it is a line of stops.
  return (
    <View style={styles.fields}>
      <View style={styles.field}>
        <Text style={styles.fieldName}>Harness</Text>
        <Choice
          accessibilityLabel="Harness"
          label={harnessLabel}
          onChange={chooseHarness}
          options={harnessNames}
          value={value.harness}
        />
      </View>
      {isAccountChosen && (
        <View style={styles.field}>
          <Text style={styles.fieldName}>Account</Text>
          <Menu
            accessibilityLabel="Account"
            isField
            label={accountLabel}
            onChange={(accountId: AccountId | null) => onChange({ ...value, accountId })}
            options={accountOptions}
            value={value.accountId}
          />
        </View>
      )}
      <View style={[styles.field, styles.raised]}>
        <Text style={styles.fieldName}>Companion (model)</Text>
        <Menu
          accessibilityLabel="Companion (model)"
          isField
          label={(id: ModelChoice) => modelLabelOf(id, models)}
          onChange={chooseModel}
          options={modelOptions}
          value={value.model}
        />
      </View>
      {isEffortChosen && (
        <View style={styles.field}>
          <Text style={styles.fieldName}>Effort</Text>
          <Steps
            accessibilityLabel="Effort"
            label={effortName}
            onChange={(effort: EffortChoice) => onChange({ ...value, effort })}
            options={effortOptions}
            value={value.effort}
          />
        </View>
      )}
    </View>
  );
}
