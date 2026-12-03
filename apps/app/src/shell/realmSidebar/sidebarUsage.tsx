import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { ReserveRows } from "../../editors/budgets";
import { PlanUsageDots } from "../../editors/planUsageDots";
import type { ServiceClient } from "../../foundation/client";
import { fontSizes, fonts, makeThemedStyles, radii, useTheme } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { handCursor, isHovered } from "../../ui/pointer";
import { usageRingLabelOf, usageShareOf } from "./usageRingRules";
import { useEscapeKey } from "./useEscapeKey";

const ringSize = 20;
const ringWidth = 3;
const ringRadius = (ringSize - ringWidth) / 2;
const ringLength = 2 * Math.PI * ringRadius;

/** A ring filled clockwise from the top to the share used; with no share it is an empty ring. */
function UsageRing({ share }: { share: number | null }) {
  const { colors } = useTheme();
  const center = ringSize / 2;
  return (
    <Svg aria-hidden height={ringSize} width={ringSize}>
      <Circle cx={center} cy={center} fill="none" r={ringRadius} stroke={colors.border} strokeWidth={ringWidth} />
      {share === null || share <= 0 ? null : (
        <Circle
          cx={center}
          cy={center}
          fill="none"
          origin={`${center}, ${center}`}
          r={ringRadius}
          rotation={-90}
          stroke={colors.accent}
          strokeDasharray={`${share * ringLength} ${ringLength}`}
          strokeLinecap="round"
          strokeWidth={ringWidth}
        />
      )}
    </Svg>
  );
}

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
  ringButton: { padding: 2, ...handCursor },
}));

/**
 * The usage ring of the sidebar's header, filled to the share of the global limits used: the one place the sidebar shows usage, which opens the host's spending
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
  const share = usageShareOf(global);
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
        accessibilityLabel={usageRingLabelOf(share)}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setOpen((open) => !open)}
        style={(state) => [local.ringButton, isHovered(state) && { opacity: 0.8 }]}
      >
        <UsageRing share={share} />
      </Pressable>
    </View>
  );
}
