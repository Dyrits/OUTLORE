import type { BackupCompanion, HarnessList, ModelChoice, ThreadPermissionMode } from "@outlore/contracts";
import { chainRowTextOf } from "../editors/presetChain";
import type { Runner } from "../editors/runner";

/** One row of the phone's Companion sheet: a model the thread can be handed to, and what runs it. */
export type SheetModel = {
  readonly detail: string;
  readonly isCurrent: boolean;
  /** Why this row's account cannot run a turn, or null. */
  readonly problem: "not installed" | "removed account" | "signed out" | null;
  readonly runner: Runner;
  readonly title: string;
};

const isSameAccount = (one: Runner, other: Runner) =>
  one.harness === other.harness && one.accountId === other.accountId;

const problemOf = (harnesses: HarnessList | null, { accountId, harness }: Runner): SheetModel["problem"] => {
  const info = harnesses?.harnesses.find((candidate) => candidate.name === harness);
  if (info === undefined) return null;
  if (info.problem !== null) return "not installed";
  const account = info.accounts.find((candidate) => candidate.id === accountId);
  if (account?.signIn === "SignedOut") return "signed out";
  // The harness's own sign-in is not listed until the host has read it.
  return account === undefined && accountId !== null ? "removed account" : null;
};

/**
 * The models the sheet offers: those of the thread's harness and account, then each backup that runs elsewhere, so a
 * phone can hand the thread over to its fallbacks too. The thread's own model stays listed when its account no longer
 * lists it, and is the only one of an account that cannot run. Effort is the sheet's own choice for the account's
 * models, while a backup names the effort it brings.
 */
export const sheetModelsOf = (
  harnesses: HarnessList | null,
  current: Runner,
  listed: ReadonlyArray<ModelChoice>,
  backups: ReadonlyArray<BackupCompanion>,
): ReadonlyArray<SheetModel> => {
  const rowOf = (runner: Runner, isCurrent: boolean, named: Runner): SheetModel => {
    const { detail, title } = chainRowTextOf(harnesses, named);
    const problem = problemOf(harnesses, runner);
    return { detail: problem === null ? detail : `${detail}, ${problem}`, isCurrent, problem, runner, title };
  };
  const offered = problemOf(harnesses, current) === null ? listed : [];
  const models = offered.includes(current.model) ? offered : [...offered, current.model];
  const elsewhere = backups.filter(
    (backup, index) =>
      !isSameAccount(backup, current) &&
      backups.findIndex((other) => isSameAccount(other, backup) && other.model === backup.model) === index,
  );
  return [
    ...models.map((model) => {
      const runner = { ...current, model };
      return rowOf(runner, model === current.model, { ...runner, effort: "default" });
    }),
    ...elsewhere.map((backup) => rowOf(backup, false, backup)),
  ];
};

/**
 * What pressing a row does: nothing on the current one or on one that cannot run; a change of model on the thread's
 * own account, under the model picker's rules; else the thread is handed to that row's runner.
 */
export const rowChoiceOf = (current: Runner, row: SheetModel): "model" | "none" | "runner" => {
  if (row.isCurrent || row.problem !== null) return "none";
  return isSameAccount(current, row.runner) ? "model" : "runner";
};

/**
 * The permission mode to set when one is pressed, or undefined when it is the one already in force: pressing what a
 * thread inherits must not stop it following the default.
 */
export const permissionChangeOf = (
  ownMode: ThreadPermissionMode | null,
  usualMode: ThreadPermissionMode | null,
  pressed: ThreadPermissionMode,
): ThreadPermissionMode | undefined => (pressed === (ownMode ?? usualMode) ? undefined : pressed);

/** The permission modes in the few letters a phone's segmented bar has room for. */
export const shortPermissionLabels = {
  Auto: "Auto",
  AutoAcceptEdits: "Edits",
  FullAccess: "Full",
  Supervised: "Supervised",
} as const satisfies Record<ThreadPermissionMode, string>;
