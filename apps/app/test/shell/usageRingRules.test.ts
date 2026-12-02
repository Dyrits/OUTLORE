import type { BudgetUse } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { usageRingLabelOf, usageShareOf } from "../../src/shell/realmSidebar/usageRingRules";

const useOf = (
  limits: { cost: number | null; tokens: number | null },
  spent: { cost: number; tokens: number },
): BudgetUse => ({ limits, spent });

describe("the share of the global limits used", () => {
  it("is the fullest of the limits that are set", () => {
    expect(usageShareOf(useOf({ cost: 10, tokens: 1000 }, { cost: 2, tokens: 600 }))).toBe(0.6);
  });

  it("ignores a limit that is not set", () => {
    expect(usageShareOf(useOf({ cost: 10, tokens: null }, { cost: 2.5, tokens: 900 }))).toBe(0.25);
  });

  it("stops at all of it once a limit is passed", () => {
    expect(usageShareOf(useOf({ cost: 10, tokens: null }, { cost: 14, tokens: 0 }))).toBe(1);
  });

  it("is null while no limit is set, so the ring has no level to draw", () => {
    expect(usageShareOf(useOf({ cost: null, tokens: null }, { cost: 3, tokens: 30 }))).toBeNull();
    expect(usageShareOf(null)).toBeNull();
  });
});

describe("labelling the usage ring", () => {
  it("names the share used, rounded to a whole percentage", () => {
    expect(usageRingLabelOf(0.624)).toBe("Usage, 62% of the limit used");
  });

  it("names only the button while there is no share", () => {
    expect(usageRingLabelOf(null)).toBe("Usage");
  });
});
