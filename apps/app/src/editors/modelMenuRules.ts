import type { AccountId, HarnessName, ModelChoice } from "@outlore/contracts";
import { harnessLabels } from "../foundation/formatting";
import { modelsMatching } from "../ui/modelSearch";
import type { PickerTab } from "./accountModels";

// What a composer's model menu lists (CHG-1090). These rules are pure: which harnesses and models it offers, and when
// it takes a search.

/** The most models the menu lists before it takes a search field. */
const listedWithoutSearch = 9;

/** One harness of the menu, signed in with one account, and the models it offers there that the search matches. */
export type ModelGroup = PickerTab & {
  /** Whether the group's name must say the account, as the harness stands there more than once. */
  readonly isAccountNamed: boolean;
};

/** Whether the menu has enough models to search them. */
export const isSearchOffered = (tabs: ReadonlyArray<PickerTab>): boolean =>
  tabs.reduce((count, tab) => count + (tab.problem === null ? tab.models.length : 0), 0) > listedWithoutSearch;

/** The harnesses to choose a model from: those that can run one, with the models the search matches, none left empty. */
export const modelGroupsOf = (tabs: ReadonlyArray<PickerTab>, query: string): ReadonlyArray<ModelGroup> => {
  const usable = tabs.filter((tab) => tab.problem === null);
  const countOf = (harness: HarnessName) => usable.filter((tab) => tab.harness === harness).length;
  return usable.flatMap((tab) => {
    const models = modelsMatching(tab.models, query);
    return models.length === 0 ? [] : [{ ...tab, isAccountNamed: countOf(tab.harness) > 1, models }];
  });
};

/** What the menu says where it has no model to list. */
export const noModelTextOf = (query: string) => (query.trim() === "" ? "No model is available." : "No model matches.");

/** A group's heading: its harness, and the account where the harness stands there twice. */
export const groupNameOf = (group: Pick<ModelGroup, "harness" | "isAccountNamed" | "label">) =>
  group.isAccountNamed ? `${harnessLabels[group.harness]} · ${group.label}` : harnessLabels[group.harness];

/**
 * Whether a model's row is the current choice: the model runs alone, with no backup, on the harness and account in use.
 * With backups it is a Companion's order of use that stands, not a model.
 */
export const isSoleModelOf = (
  current: { readonly accountId: AccountId | null; readonly harness: HarnessName; readonly model: ModelChoice },
  backups: ReadonlyArray<unknown> | null,
  group: Pick<ModelGroup, "accountId" | "harness">,
  model: string,
): boolean =>
  backups !== null &&
  backups.length === 0 &&
  group.harness === current.harness &&
  group.accountId === current.accountId &&
  model === current.model;
