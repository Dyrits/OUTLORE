import type { AccountBudget, BudgetWindow, HarnessName } from "@outlore/contracts";
import { currentWindowsOf, leftPercentOf, resetsInTextOf } from "../editors/planUsage";
import { clockOf, harnessLabels } from "../foundation/formatting";
import { accountBudgetTextOf, budgetUseTextOf, meterLevelOf } from "../foundation/labels";

/** One budget of the page: a limit of the global budget, or what the owner set on one account. */
export type BudgetLine = {
  /** The budget the line belongs to: the global one has a line for each of its limits. */
  readonly budget: string;
  readonly key: string;
  readonly level: "normal" | "warning" | "reached";
  readonly name: string;
  readonly text: string;
};

const units = ["cost", "tokens"] as const;
const severity = { normal: 0, reached: 2, warning: 1 } as const;

/** The state of the tightest limit an account's budget sets. */
const accountLevelOf = (account: AccountBudget): BudgetLine["level"] =>
  units.reduce<BudgetLine["level"]>((worst, unit) => {
    const limit = account.limits[unit];
    const level = limit === null ? "normal" : meterLevelOf(account.spent[unit], limit);
    return severity[level] > severity[worst] ? level : worst;
  }, "normal");

/**
 * The budgets the owner set (budget-control, Seeing budget use and consumption): each limit of the global budget, then
 * each account that has one. `isGlobalBudgetSet` is null until the global budget is read.
 */
export const budgetLinesOf = (
  global: BudgetWindow | null,
  accounts: ReadonlyArray<AccountBudget>,
): { readonly isGlobalBudgetSet: boolean | null; readonly lines: ReadonlyArray<BudgetLine> } => {
  const globalLines =
    global === null
      ? []
      : units.flatMap((unit) => {
          const limit = global.limits[unit];
          return limit === null
            ? []
            : [
                {
                  budget: "global",
                  key: `global-${unit}`,
                  level: meterLevelOf(global.spent[unit], limit),
                  name: `Global · ${global.period?.toLowerCase() ?? "month"}`,
                  text: budgetUseTextOf(unit, global.spent[unit], limit),
                } satisfies BudgetLine,
              ];
        });
  const accountLines = accounts
    .filter((account) => account.limits.cost !== null || account.limits.tokens !== null)
    .map(
      (account): BudgetLine => ({
        budget: `${account.harness}:${account.accountId ?? ""}`,
        key: `${account.harness}:${account.accountId ?? ""}`,
        level: accountLevelOf(account),
        name: `${harnessLabels[account.harness]} · ${account.label}`,
        text: accountBudgetTextOf(account),
      }),
    );
  return {
    isGlobalBudgetSet: global === null ? null : global.limits.cost !== null || global.limits.tokens !== null,
    lines: [...globalLines, ...accountLines],
  };
};

/** How many budgets there are and how many have none of their limits reached. */
export const budgetsWithinOf = (lines: ReadonlyArray<BudgetLine>) => {
  const budgets = new Set(lines.map((line) => line.budget));
  const reached = new Set(lines.filter((line) => line.level === "reached").map((line) => line.budget));
  return { total: budgets.size, within: budgets.size - reached.size };
};

/** One plan limit of an account as a row. */
export type PlanRow = {
  /** The limit's window, when it starts over and when it was read. */
  readonly detail: string;
  readonly harness: HarnessName;
  readonly key: string;
  readonly level: "normal" | "warning" | "reached";
  readonly name: string;
  readonly usedPercent: number;
};

const accountNameOf = (account: AccountBudget) => `${harnessLabels[account.harness]} · ${account.label}`;

const startsOverTextOf = (resetsAt: number, now: number) =>
  resetsAt <= 0 ? "not started" : resetsAt <= now ? "reset" : `resets in ${resetsInTextOf(resetsAt - now)}`;

/** Each account's plan limits as they stand at `now` (budget-control, Plan limits). */
export const planRowsOf = (accounts: ReadonlyArray<AccountBudget>, now: number): ReadonlyArray<PlanRow> =>
  accounts.flatMap((account): ReadonlyArray<PlanRow> => {
    const { harness, planLimits } = account;
    const key = `${harness}:${account.accountId ?? ""}`;
    const name = accountNameOf(account);
    if (planLimits === null) return [];
    return currentWindowsOf(planLimits.windows, now).map((window) => ({
      detail: `${window.label} · ${startsOverTextOf(window.resetsAt, now)} · as of ${clockOf(planLimits.readAt)}`,
      harness,
      key: `${key}:${window.label}`,
      level: meterLevelOf(window.usedPercent, 100),
      name,
      usedPercent: 100 - leftPercentOf(window),
    }));
  });

/** The accounts whose harness reports no plan limit, by name: an unknown use is said, never drawn as zero. */
export const unreportedPlansOf = (accounts: ReadonlyArray<AccountBudget>): ReadonlyArray<string> =>
  accounts.filter((account) => (account.planLimits?.windows.length ?? 0) === 0).map(accountNameOf);
