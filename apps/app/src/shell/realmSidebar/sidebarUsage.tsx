import { View } from "react-native";
import { ReserveRows } from "../../editors/budgets";
import { PlanUsageDots } from "../../editors/planUsageDots";
import type { ServiceClient } from "../../foundation/client";
import { makeThemedStyles } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";

const useSidebarUsageStyles = makeThemedStyles((colors) => ({
  section: {
    borderColor: colors.edge,
    borderTopWidth: 1,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
}));

/**
 * The wide sidebar's usage section (task 26): budget meters when global limits are set, and provider marks with
 * status dots whose limits show on hover, with no usage ring. Renders nothing when neither is present.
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
