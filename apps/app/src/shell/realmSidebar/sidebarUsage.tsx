import { View } from "react-native";
import { ReserveRows } from "../../editors/budgets";
import { PlanUsageDots } from "../../editors/planUsageDots";
import type { ServiceClient } from "../../foundation/client";
import { makeThemedStyles } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";

const useSidebarUsageStyles = makeThemedStyles(() => ({
  section: {
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
}));

/**
 * The wide sidebar's usage section (task 26): budget meters when global limits are set, and provider marks with
 * status dots, centered, whose limits show on hover, with no usage ring and no rule above (the bottom bar's rule
 * closes the section). Renders nothing when neither is present.
 */
export function SidebarUsage({ client }: { client: ServiceClient }) {
  const local = useSidebarUsageStyles();
  const { data: global } = useServiceQuery(client, { _tag: "ReadBudget", missionId: null });
  const { data: budgets } = useServiceQuery(client, { _tag: "ReadAccountBudgets" });
  const hasLimits = global !== null && (global.limits.cost !== null || global.limits.tokens !== null);
  const hasPlanUsage =
    budgets?.some((budget) => budget.planLimits !== null && budget.planLimits.windows.length > 0) ?? false;
  if (!hasLimits && !hasPlanUsage) return null;
  return (
    <View style={local.section}>
      {hasLimits && global !== null && <ReserveRows use={global} />}
      {hasPlanUsage && <PlanUsageDots client={client} />}
    </View>
  );
}
