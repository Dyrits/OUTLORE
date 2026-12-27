import type { AccountBudget, UsageReport } from "@outlore/contracts";
import { act, createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { SidebarShown } from "../../src/foundation/shellContext";
import { PlanLimits } from "../../src/usage/usageAllowances";
import { emptyAmounts } from "../../src/usage/usageFormat";
import { UsageScreen } from "../../src/usage/usagePage";
import { flush } from "../fixtures/fakeRealmHost";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { type PageElement, press } from "../fixtures/standInPage";

// The Reserves page as the redesign lays it out: figures in cards, plan limits and budgets as rows (CHG-1083).

const amounts = {
  ...emptyAmounts,
  estimated: 4.5,
  pricedTurns: 3,
  tokens: { cacheCreation: 0, cacheRead: 9_000, input: 1_000, output: 500 },
  turns: 3,
};

const report: UsageReport = {
  amounts,
  breakdowns: [
    {
      dimension: "Harness",
      hiddenRows: 0,
      rows: [{ amounts, harness: "claude", key: "claude", name: null }],
      total: amounts,
    },
  ],
  days: [{ byHarness: [{ amounts, harness: "claude" }], day: "2026-11-06" }],
  gaps: { earlierTurns: 0, emptyTokenTurns: 0, turnsWithoutUsage: 0, unpricedTurns: 0 },
  messages: { assistant: 3, user: 2 },
  period: { firstDay: "2026-11-01", from: 0, lastDay: "2026-11-30", to: 1 },
  quests: 2,
  records: {
    hiddenCount: 0,
    rows: [
      {
        billing: "Subscription",
        cost: 0.5,
        endedAt: new Date(2026, 10, 6, 12).getTime(),
        harness: "claude",
        isReported: false,
        model: null,
        questName: "Port the parser",
        threadTitle: null,
        tokens: { cacheCreation: 0, cacheRead: 0, input: 10, output: 5 },
        turnId: "turn-1",
      },
    ],
  },
  startedAt: null,
  threads: 2,
  updatedAt: null,
};

const account = {
  accountId: null,
  consumption: emptyAmounts,
  harness: "claude",
  label: "Studio",
  lastChange: null,
  limits: { cost: 10, tokens: null },
  nextStart: null,
  period: "Month",
  planLimits: { readAt: 0, windows: [{ label: "5-hour", resetsAt: 0, usedPercent: 82 }] },
  remaining: { cost: 0, tokens: null },
  since: 0,
  spent: { cost: 10, tokens: 0 },
} as unknown as AccountBudget;

const silent = {
  ...account,
  harness: "codex",
  label: "Laptop",
  limits: { cost: null, tokens: null },
  planLimits: null,
};

const reads = {
  ReadAccountBudgets: [account, silent],
  ReadBudget: {
    byHarness: [],
    byModel: [],
    consumption: emptyAmounts,
    limits: { cost: 50, tokens: null },
    nextStart: null,
    parts: [],
    period: "Month",
    periodStart: null,
    spent: { cost: 4.5, tokens: 0 },
    stop: null,
  },
  ReadUsage: report,
};

const pageOf = async (hasSidebar: boolean, isEmbedded = false, read: typeof reads = reads) => {
  const host = await connectHeldHost({ reads: read });
  const screen = createElement(UsageScreen, { client: host.client, isEmbedded });
  return mount(createElement(SidebarShown.Provider, { value: hasSidebar }, screen));
};

/** Where a section starts among everything drawn, so the order of two can be compared. */
const placeOf = (elements: ReadonlyArray<PageElement>, label: string) =>
  elements.findIndex((element) => element.getAttribute("aria-label") === label);

describe("the Reserves page", () => {
  it("shows the cost, the tokens and the budgets within their limit beside the sidebar", async () => {
    const page = await pageOf(true);
    for (const text of ["Reserves", "Cost, 30 days", "≈ $4.50", "API estimate, USD", "1.50K", "Budgets", "1 of 2"])
      expect(shows(page, text), text).toBe(true);
    const all = page.select(() => true);
    expect(placeOf(all, "Daily cost")).toBeLessThan(placeOf(all, "Plan limits"));
  });

  it("shows the cost alone on a phone, with the tokens under it, and the limits before the graph", async () => {
    const page = await pageOf(false);
    expect(shows(page, "Reserves")).toBe(false);
    expect(shows(page, "Tokens without cache reads")).toBe(true);
    expect(shows(page, "1 of 2")).toBe(false);
    expect(shows(page, "1.50K tokens without cache reads, in 3 turns, 2 quests, 2 threads. API estimate, USD")).toBe(
      true,
    );
    const all = page.select(() => true);
    expect(placeOf(all, "Plan limits")).toBeLessThan(placeOf(all, "Daily cost"));
    expect(placeOf(all, "Budgets")).toBeLessThan(placeOf(all, "Daily cost"));
  });

  it("draws each plan window with what is used, and each budget with what is spent", async () => {
    const page = await pageOf(true);
    expect(shows(page, "82% used")).toBe(true);
    expect(shows(page, "Limits not reported: Codex · Laptop")).toBe(true);
    expect(page.select((element) => element.textContent.startsWith("5-hour · not started"))).not.toEqual([]);
    expect(shows(page, "Global · month")).toBe(true);
    expect(shows(page, "$4.50 of $50.00")).toBe(true);
  });

  it("narrows the page to a harness from the graph's legend", async () => {
    const page = await pageOf(true);
    const legend = buttonOf(page, "Claude Code: ≈ $4.50, 1.50K tokens");
    press(legend);
    // The filtered report is read again before the page draws it.
    await act(async () => {
      await flush();
    });
    expect(page.select((element) => element.getAttribute("aria-label") === "Active filters")).not.toEqual([]);
  });

  it("titles the cost with the day chosen in the graph", async () => {
    const page = await pageOf(true);
    const bar = page.select((element) => element.getAttribute("aria-label")?.startsWith("Nov 6") === true)[0];
    if (bar === undefined) throw new Error("No bar for Nov 6.");
    press(bar);
    await act(async () => {
      await flush();
    });
    expect(shows(page, "Cost, Nov 6")).toBe(true);
    expect(shows(page, "Cost, 30 days")).toBe(false);
  });

  it("drops the turn records' time column on a phone, and says the time under the name", async () => {
    for (const hasSidebar of [true, false]) {
      const page = await pageOf(hasSidebar);
      press(buttonOf(page, "Claude Code: ≈ $4.50, 1.50K tokens"));
      await act(async () => {
        await flush();
      });
      expect(shows(page, "When"), String(hasSidebar)).toBe(hasSidebar);
      // Only the merged line reads the time, a separator, then the harness.
      const merged = page.select((element) => /^Nov 6, [^·]* · Claude Code/.test(element.textContent));
      expect(merged.length > 0, String(hasSidebar)).toBe(!hasSidebar);
      const column = page.select((element) => /^Nov 6, [\d:\s]+[AP]M$/.test(element.textContent));
      expect(column.length > 0, String(hasSidebar)).toBe(hasSidebar);
    }
  });

  it("draws the daily tokens once Tokens is chosen", async () => {
    const page = await pageOf(true);
    const barOfNov6 = () =>
      page.select((element) => element.getAttribute("aria-label")?.startsWith("Nov 6") === true)[0];
    expect(shows(page, "Daily cost")).toBe(true);
    expect(barOfNov6()?.getAttribute("aria-label")).toContain("$4.50");
    press(buttonOf(page, "Tokens"));
    expect(shows(page, "Daily tokens")).toBe(true);
    expect(barOfNov6()?.getAttribute("aria-label")).not.toContain("$");
    // The axis is drawn to the day's 1,500 tokens, not to its few dollars.
    const chart = page.select((element) => element.getAttribute("aria-label") === "Daily tokens")[0];
    expect(page.select((element) => chart?.contains(element) === true && element.textContent === "500")).not.toEqual(
      [],
    );
  });

  it("draws a day split between harnesses no taller than its total", async () => {
    const dayOf = (day: string, spent: ReadonlyArray<readonly ["claude" | "codex", number]>) => ({
      byHarness: spent.map(([harness, estimated]) => ({ amounts: { ...amounts, estimated }, harness })),
      day,
    });
    const days = [
      dayOf("2026-11-05", [["claude", 200]]),
      dayOf("2026-11-06", [
        ["claude", 96],
        ["codex", 3],
      ]),
    ];
    const page = await pageOf(true, false, { ...reads, ReadUsage: { ...report, days } });
    const bar = page.select((element) => element.getAttribute("aria-label")?.startsWith("Nov 6") === true)[0];
    if (bar === undefined) throw new Error("No bar for Nov 6.");
    const heights = page
      .select((element) => bar.contains(element) && String(element.style.height ?? "").endsWith("px"))
      .map((element) => Number.parseFloat(String(element.style.height)));
    expect(heights).toHaveLength(2);
    // 99 of 200 on a plot of 180 pixels, less the 2 pixel gap between the two segments.
    expect(heights.reduce((total, height) => total + height, 0)).toBeCloseTo((99 / 200) * 180 - 2);
  });

  it("says the tokens are unavailable when no turn reported a count, not that there are none", async () => {
    const unreported = {
      ...report,
      amounts: { ...amounts, tokens: emptyAmounts.tokens },
      gaps: { ...report.gaps, emptyTokenTurns: amounts.turns },
    };
    const wide = await pageOf(true, false, { ...reads, ReadUsage: unreported });
    const card = wide.select(
      (element) => element.textContent === "Tokens without cache readsUnavailable3 turns, 2 quests, 2 threads",
    );
    expect(card).not.toEqual([]);
    const phone = await pageOf(false, false, { ...reads, ReadUsage: unreported });
    expect(shows(phone, "Tokens unavailable, in 3 turns, 2 quests, 2 threads. API estimate, USD")).toBe(true);
  });

  it("moves a plan window on while the page stays open", async () => {
    vi.useFakeTimers();
    try {
      const planLimits = { readAt: 0, windows: [{ label: "5-hour", resetsAt: Date.now() + 90_000, usedPercent: 82 }] };
      const page = await mount(createElement(PlanLimits, { accounts: [{ ...account, planLimits }] }));
      expect(shows(page, "82% used")).toBe(true);
      act(() => {
        vi.advanceTimersByTime(120_000);
      });
      expect(shows(page, "82% used")).toBe(false);
      expect(shows(page, "0% used")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves the heading to the Workshop inside its Reserves section", async () => {
    const page = await pageOf(true, true);
    expect(shows(page, "Usage, budgets and what your plans report.")).toBe(false);
    expect(shows(page, "Cost, 30 days")).toBe(true);
  });
});
