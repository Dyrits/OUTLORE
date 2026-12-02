import type { BudgetUse } from "@outlore/contracts";

/** The share of the global limits used, from 0 to 1: the fullest of the limits that are set, or null when none is. */
export const usageShareOf = (use: BudgetUse | null): number | null => {
  if (use === null) return null;
  const shares = (["cost", "tokens"] as const).flatMap((unit) => {
    const limit = use.limits[unit];
    return limit === null ? [] : [Math.min(1, Math.max(0, use.spent[unit] / limit))];
  });
  return shares.length === 0 ? null : Math.max(...shares);
};

/** The accessible label of the usage ring: the share used when there is one. */
export const usageRingLabelOf = (share: number | null): string =>
  share === null ? "Usage" : `Usage, ${Math.round(share * 100)}% of the limit used`;
