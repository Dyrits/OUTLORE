import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ReserveRows } from "../../editors/budgets";
import { PlanUsageDots } from "../../editors/planUsageDots";
import type { ServiceClient } from "../../foundation/client";
import { fontSizes, fonts, makeThemedStyles, radii } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { handCursor, isHovered } from "../../ui/pointer";
import { useEscapeKey } from "./escapeKey";

const useSidebarUsageStyles = makeThemedStyles((colors) => ({
  popover: {
    backgroundColor: colors.canvas,
    borderColor: colors.edge,
    borderRadius: radii.lg,
    borderWidth: 1,
    boxShadow: "0 10px 28px rgba(0, 0, 0, 0.2)",
    gap: 10,
    padding: 10,
    position: "absolute",
    right: 0,
    top: 30,
    width: 264,
    zIndex: 20,
  },
  popoverTitle: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  ring: {
    borderColor: colors.accent,
    borderRadius: radii.pill,
    borderRightColor: colors.border,
    borderRightWidth: 3,
    borderWidth: 3,
    height: 20,
    width: 20,
  },
  ringButton: { padding: 2, ...handCursor },
}));

/**
 * The usage ring of the sidebar's header: the one place the sidebar shows usage, which opens the host's spending
 * against its global limits and the plans' limit dots, and nothing at all while there is nothing to show.
 */
export function SidebarUsage({ client }: { client: ServiceClient }) {
  const local = useSidebarUsageStyles();
  const [isOpen, setOpen] = useState(false);
  const { data: global } = useServiceQuery(client, { _tag: "ReadBudget", missionId: null });
  const { data: budgets } = useServiceQuery(client, { _tag: "ReadAccountBudgets" });
  const hasLimits = global !== null && (global.limits.cost !== null || global.limits.tokens !== null);
  const hasPlanUsage =
    budgets?.some((budget) => budget.planLimits !== null && budget.planLimits.windows.length > 0) ?? false;
  useEscapeKey(isOpen, () => setOpen(false));
  if (!hasLimits && !hasPlanUsage) return null;
  return (
    <View>
      {isOpen && (
        <View accessibilityLabel="Usage details" style={local.popover}>
          <Text style={local.popoverTitle}>Usage</Text>
          {hasLimits && global !== null && <ReserveRows use={global} />}
          {hasPlanUsage && <PlanUsageDots client={client} />}
        </View>
      )}
      <Pressable
        accessibilityLabel="Usage"
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setOpen((open) => !open)}
        style={(state) => [local.ringButton, isHovered(state) && { opacity: 0.8 }]}
      >
        <View style={local.ring} />
      </Pressable>
    </View>
  );
}
