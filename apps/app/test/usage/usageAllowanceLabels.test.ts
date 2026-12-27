import type { AccountBudget, BudgetWindow } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { budgetLinesOf, budgetsWithinOf, planRowsOf, unreportedPlansOf } from "../../src/usage/usageAllowanceLabels";
import { emptyAmounts } from "../../src/usage/usageFormat";

// The budgets and plan limits the Reserves page lists (CHG-1083).

describe("listing the budgets and plan limits", () => {
  const global = (partial: Partial<BudgetWindow> = {}) =>
    ({
      limits: { cost: null, tokens: null },
      period: "Month",
      spent: { cost: 0, tokens: 0 },
      ...partial,
    }) as BudgetWindow;
  const account = (partial: Partial<AccountBudget> = {}) =>
    ({
      accountId: null,
      consumption: emptyAmounts,
      harness: "codex",
      label: "This computer",
      lastChange: null,
      limits: { cost: null, tokens: null },
      nextStart: null,
      period: null,
      planLimits: null,
      remaining: { cost: null, tokens: null },
      since: 0,
      spent: { cost: 0, tokens: 0 },
      ...partial,
    }) as AccountBudget;

  it("lists no budget until one is set, and says whether the global one is", () => {
    expect(budgetLinesOf(global(), [account()])).toEqual({ isGlobalBudgetSet: false, lines: [] });
    expect(budgetLinesOf(null, []).isGlobalBudgetSet).toBeNull();
  });

  it("shows a global limit with what is spent against it, orange from 80% and red when reached", () => {
    const view = budgetLinesOf(global({ limits: { cost: 10, tokens: null }, spent: { cost: 8.5, tokens: 0 } }), []);
    expect(view.isGlobalBudgetSet).toBe(true);
    expect(view.lines).toEqual([
      { budget: "global", key: "global-cost", level: "warning", name: "Global · month", text: "$8.50 of $10.00" },
    ]);
    expect(
      budgetLinesOf(global({ limits: { cost: 10, tokens: null }, spent: { cost: 10, tokens: 0 } }), []).lines[0]?.level,
    ).toBe("reached");
  });

  it("lists an account's budget once, at the state of its tightest limit", () => {
    const tight = account({
      limits: { cost: 10, tokens: 100 },
      remaining: { cost: 9, tokens: 0 },
      spent: { cost: 1, tokens: 100 },
    });
    const [line, ...rest] = budgetLinesOf(global(), [tight]).lines;
    expect(rest).toEqual([]);
    expect(line).toMatchObject({ key: "codex:", level: "reached", name: "Codex · This computer" });
  });

  it("counts the global budget once whatever its limits, and out as soon as one is reached", () => {
    const both = global({ limits: { cost: 10, tokens: 100 }, spent: { cost: 10, tokens: 1 } });
    expect(budgetsWithinOf(budgetLinesOf(both, []).lines)).toEqual({ total: 1, within: 0 });
    const room = global({ limits: { cost: 10, tokens: 100 }, spent: { cost: 9, tokens: 1 } });
    expect(budgetsWithinOf(budgetLinesOf(room, []).lines)).toEqual({ total: 1, within: 1 });
  });

  it("gives each plan window a row with what is used and when it starts over, and names who reports none", () => {
    const now = 1_000_000;
    const planLimits = {
      readAt: now,
      windows: [
        { label: "5-hour", resetsAt: now + 90 * 60_000, usedPercent: 82.4 },
        { label: "Weekly", resetsAt: now - 1, usedPercent: 60 },
        { label: "Monthly", resetsAt: 0, usedPercent: 0 },
      ],
    };
    const accounts = [account({ planLimits }), account({ harness: "claude", label: "Work" })];
    const rows = planRowsOf(accounts, now);
    expect(unreportedPlansOf(accounts)).toEqual(["Claude Code · Work"]);
    expect(rows.map(({ level, name, usedPercent }) => [name, usedPercent, level])).toEqual([
      ["Codex · This computer", 82, "warning"],
      ["Codex · This computer", 0, "normal"],
      ["Codex · This computer", 0, "normal"],
    ]);
    expect(rows.map((row) => row.detail.split(" · as of ")[0])).toEqual([
      "5-hour · resets in 1h 30m",
      "Weekly · reset",
      "Monthly · not started",
    ]);
  });
});
