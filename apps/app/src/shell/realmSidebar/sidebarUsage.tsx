import { View } from "react-native";
import { ReserveRows } from "../../editors/budgets";
import { PlanUsageDots } from "../../editors/planUsageDots";
import type { ServiceClient } from "../../foundation/client";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { useRailStyles } from "../railStyles";

/** The host's spending against its global limits and the plans' limit rings, shown only when there is something to show. */
export function SidebarUsage({ client }: { client: ServiceClient }) {
  const local = useRailStyles();
  const { data: global } = useServiceQuery(client, { _tag: "ReadBudget", missionId: null });
  const { data: budgets } = useServiceQuery(client, { _tag: "ReadAccountBudgets" });
  const hasLimits = global !== null && (global.limits.cost !== null || global.limits.tokens !== null);
  const hasPlanUsage =
    budgets?.some((budget) => budget.planLimits !== null && budget.planLimits.windows.length > 0) ?? false;
  if (!hasLimits && !hasPlanUsage) return null;
  return (
    <View>
      {hasLimits && (
        <View style={local.spending}>
          <ReserveRows use={global} />
        </View>
      )}
      {hasPlanUsage && <PlanUsageDots client={client} />}
    </View>
  );
}
