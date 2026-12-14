import type { AccountId, EffortChoice, HarnessList, ModelChoice } from "@outlore/contracts";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { effortName, modelLabelOf } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { Choice, Menu } from "../ui/pickers";
import { Steps } from "../ui/steps";
import { harnessNames } from "./accountModels";
import type { Runner } from "./runner";
import { useRunnerPicker } from "./useRunnerPicker";

/** Named form fields for choosing a Companion's harness, account, model, and effort. */
export function RunnerFields({
  client,
  harnesses,
  isAccountShown = true,
  onChange,
  value,
}: {
  /** Asks the provider for a model's effort levels when its model list does not give them (OpenCode). */
  client?: ServiceClient;
  harnesses: HarnessList | null;
  /** Whether the account can be chosen; Settings' defaults have none. */
  isAccountShown?: boolean;
  onChange: (runner: Runner) => void;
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
  } = useRunnerPicker({ client, harnesses, isAccountShown, onChange, value });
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
