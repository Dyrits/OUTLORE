import type { AccountId, EffortChoice, HarnessList, HarnessName, ModelChoice } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { harnessLabels } from "../foundation/formatting";
import { harnessOfAccount } from "./accountModels";
import type { PresetChoice } from "./presets";
import type { Runner } from "./runner";
import { changedHarnessOf, companionOf, keptOptionsOf } from "./runnerChoices";
import { effortsOf, useModelEfforts } from "./useModelEfforts";

/**
 * What the pickers of a runner decide with: the harness, account, model and effort that can be chosen, and what each
 * change does to the runner. It is apart from the components that draw them because the preset editor draws the
 * runner's panel, and the Companion picker draws the preset editor: neither may import the other's component.
 */
export function useRunnerPicker({
  client,
  harnesses,
  isAccountShown,
  onChange,
  presetChoice,
  value,
}: {
  client?: ServiceClient | undefined;
  harnesses: HarnessList | null;
  isAccountShown: boolean;
  onChange: (runner: Runner) => void;
  presetChoice?: PresetChoice | null | undefined;
  value: Runner;
}) {
  const harnessInfo = harnesses?.harnesses.find((candidate) => candidate.name === value.harness);
  // The harness as the chosen account sees it: its models are that account's own.
  const harness = harnessOfAccount(harnessInfo, value.accountId);
  const models = harness?.models ?? [];
  const accounts = harnessInfo?.accounts ?? [];
  const accountIds = accounts.map((account) => account.id);
  const harnessLabel = (name: HarnessName) => {
    const problem = harnesses?.harnesses.find((candidate) => candidate.name === name)?.problem ?? null;
    return problem === null ? harnessLabels[name] : `${harnessLabels[name]} (not installed)`;
  };
  const chooseHarness = (harness: HarnessName) => onChange(changedHarnessOf(harnesses, value, harness));
  const chooseCompanion = (harness: HarnessName, accountId: AccountId | null, model: ModelChoice) =>
    onChange(companionOf(harnesses, value, harness, accountId, model));
  const chooseModel = (model: ModelChoice) => chooseCompanion(value.harness, value.accountId, model);
  const effortOptions = effortsOf(useModelEfforts(client, harness, value), value.effort);
  // A model that offers no level of effort has nothing to choose.
  const isEffortChosen = effortOptions.length > 1;
  const accountLabel = (id: AccountId | null) => {
    const account = accounts.find((candidate) => candidate.id === id);
    return account === undefined
      ? "Removed account"
      : account.signIn === "SignedOut"
        ? `${account.label} (signed out)`
        : account.label;
  };
  const accountOptions = keptOptionsOf(accountIds, value.accountId);
  const isAccountChosen = isAccountShown && accountIds.length > 1;
  const modelOptions = keptOptionsOf(
    models.map((model) => model.id),
    value.model,
  );
  const picker = {
    accountId: value.accountId,
    effort: value.effort,
    effortOptions,
    harness: value.harness,
    harnesses,
    isAccountShown,
    model: value.model,
    onEffort: (effort: EffortChoice) => onChange({ ...value, effort }),
    onModel: chooseCompanion,
    // A preset must never fall back to a primary-only change.
    ...(presetChoice == null ? {} : { presetChoice }),
  };
  return {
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
  };
}
