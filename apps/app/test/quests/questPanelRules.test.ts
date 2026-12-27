import type { ConnectorChoiceCard, JournalEntry } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  briefingTextOf,
  budgetValueOf,
  connectorsValueOf,
  folderValueOf,
  journalValueOf,
  loreValueOf,
} from "../../src/quests/questPanelRules";

// What the rows of the quest's panel say (CHG-1075).

const entriesOf = (count: number) => ({ entries: Array.from({ length: count }, () => ({}) as JournalEntry) });

const connector = (name: string, rest: Partial<ConnectorChoiceCard> = {}) =>
  ({
    choice: "On",
    inherited: "Off",
    inheritedFrom: null,
    isEnabled: true,
    name,
    state: "Ready",
    ...rest,
  }) as ConnectorChoiceCard;

describe("the quest panel's words", () => {
  it("counts the journal's entries, and says nothing while it is read", () => {
    expect(journalValueOf(null)).toBeUndefined();
    expect([0, 1, 12].map((count) => journalValueOf(entriesOf(count)))).toEqual([
      "No entries",
      "1 entry",
      "12 entries",
    ]);
  });

  it("says how much lore is in scope and the share of the window it takes", () => {
    const of = (count: number) => loreValueOf({ count, tokens: 500 * count, windowTokens: 200_000 });
    expect([0, 1, 3].map(of)).toEqual(["No entries", "1 entry, 0.3%", "3 entries, 0.8%"]);
  });

  it("names the thread's folder, or why it has none to name", () => {
    const of = (rest: object | null) => folderValueOf(rest as Parameters<typeof folderValueOf>[0]);
    expect(of({ name: "storefront", path: "/tmp/storefront" })).toBe("/tmp/storefront");
    expect(of({ isMissing: true, name: "storefront", path: "/tmp/storefront" })).toBe("Missing: /tmp/storefront");
    expect(of({ isMissing: true, name: "storefront", path: null })).toBe("Missing: storefront");
    expect(of(null)).toBe("The quest's own scratch folder");
  });

  it("shows the briefing, or why there is none to show", () => {
    expect(briefingTextOf({ briefing: " Tests pass.\n" }, null)).toEqual({
      isError: false,
      isQuiet: false,
      refreshError: null,
      text: "Tests pass.",
    });
    expect(briefingTextOf({ briefing: "  " }, null)).toEqual({
      isError: false,
      isQuiet: true,
      refreshError: null,
      text: "No briefing yet.",
    });
    expect(briefingTextOf(null, null)).toMatchObject({ isError: false, isQuiet: true, text: "Reading…" });
    expect(briefingTextOf(null, "Not now.")).toMatchObject({ isError: true, isQuiet: true, text: "Not now." });
  });

  it("keeps the last briefing and says why it could not be read again", () => {
    expect(briefingTextOf({ briefing: "Tests pass." }, "Not now.")).toEqual({
      isError: false,
      isQuiet: false,
      refreshError: "Not now.",
      text: "Tests pass.",
    });
  });

  it("names the connectors that are on, whether switched here or inherited", () => {
    expect(connectorsValueOf(null)).toBeUndefined();
    expect(connectorsValueOf([])).toBe("None installed");
    expect(connectorsValueOf([connector("GitHub", { choice: "Off" })])).toBe("None on");
    expect(connectorsValueOf([connector("GitHub"), connector("Linear", { choice: null, inherited: "On" })])).toBe(
      "GitHub, Linear",
    );
    expect(connectorsValueOf([connector("GitHub"), connector("Linear"), connector("Notion")])).toBe(
      "GitHub and 2 more",
    );
    expect(connectorsValueOf([connector("GitHub", { isEnabled: false })])).toBe("None on");
    expect(connectorsValueOf([connector("GitHub", { state: "NeedsConnecting" })])).toBe("GitHub (needs connecting)");
    const three = [connector("GitHub"), connector("Linear", { state: "NeedsConnecting" }), connector("Notion")];
    expect(connectorsValueOf(three)).toBe("Linear (needs connecting) and 2 more");
  });

  it("says what a quest's budget has spent against its limit", () => {
    const spent = { cost: 1.2, tokens: 3000 };
    const of = (tokens: number | null, cost: number | null) =>
      budgetValueOf({ limits: { cost, tokens }, spent } as Parameters<typeof budgetValueOf>[0]);
    expect(of(10_000, 5)).toBe("3,000 of 10,000 tokens");
    expect(of(null, 5)).toBe("$1.20 of $5.00");
    expect(of(null, null)).toBe("No limit");
  });
});
