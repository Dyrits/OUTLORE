import type { AccountBudget } from "@outlore/contracts";
import { Text, View } from "react-native";
import { makeThemedStyles, useTheme } from "../foundation/theme";
import { useMinuteNow } from "../foundation/useMinuteNow";
import { CardRows } from "../ui/cardRows";
import { ProviderMark } from "../ui/providerMarks";
import { type BudgetLine, planRowsOf, unreportedPlansOf } from "./usageAllowanceLabels";
import { useUsageStyles } from "./usageStyles";

/**
 * Each account's plan limits: a row for each window with a bar of what is used, orange from 80% and red at 100%. The
 * accounts that report none are named together under the rows.
 */
export function PlanLimits({ accounts }: { accounts: ReadonlyArray<AccountBudget> }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const shared = useUsageStyles();
  // Renewed each minute, so a countdown runs and a passed reset shows while the page stays open.
  const rows = planRowsOf(accounts, useMinuteNow());
  const unreported = unreportedPlansOf(accounts);
  if (accounts.length === 0) return null;
  const barColors = { normal: colors.accent, reached: colors.danger, warning: colors.warning } as const;
  return (
    <View accessibilityLabel="Plan limits" style={shared.section}>
      <Text accessibilityRole="header" style={shared.heading}>
        Plan limits
      </Text>
      {rows.length > 0 && (
        <CardRows>
          {rows.map((row) => (
            <View key={row.key} style={shared.row}>
              <ProviderMark harness={row.harness} size={22} />
              <View style={shared.words}>
                <Text style={shared.name}>{row.name}</Text>
                <Text style={shared.meta}>{row.detail}</Text>
              </View>
              <View style={local.gauge}>
                <View style={local.track}>
                  <View style={[local.bar, { backgroundColor: barColors[row.level], width: `${row.usedPercent}%` }]} />
                </View>
                <Text style={shared.percent}>{row.usedPercent}% used</Text>
              </View>
            </View>
          ))}
        </CardRows>
      )}
      {unreported.length > 0 && <Text style={shared.meta}>Limits not reported: {unreported.join(", ")}</Text>}
    </View>
  );
}

/** The budgets the owner set, each with what is spent against it. */
export function Budgets({
  isGlobalBudgetSet,
  lines,
}: {
  isGlobalBudgetSet: boolean | null;
  lines: ReadonlyArray<BudgetLine>;
}) {
  const { colors } = useTheme();
  const shared = useUsageStyles();
  const levelColors = { normal: colors.textMuted, reached: colors.dangerText, warning: colors.warningText } as const;
  return (
    <View accessibilityLabel="Budgets" style={shared.section}>
      <Text accessibilityRole="header" style={shared.heading}>
        Budgets
      </Text>
      {isGlobalBudgetSet === false && <Text style={shared.meta}>No global budget is set.</Text>}
      {lines.length > 0 && (
        <CardRows>
          {lines.map((line) => (
            <View key={line.key} style={shared.row}>
              <View style={shared.words}>
                <Text style={shared.name}>{line.name}</Text>
                <Text style={[shared.meta, { color: levelColors[line.level] }]}>{line.text}</Text>
              </View>
            </View>
          ))}
        </CardRows>
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  bar: { borderRadius: radii.pill, height: "100%" },
  // The bar takes what the row has left; in a narrow window it goes under the name, across the card.
  gauge: { alignItems: "center", flexBasis: 220, flexDirection: "row", flexGrow: 1, gap: 12, maxWidth: 320 },
  track: { backgroundColor: colors.control, borderRadius: radii.pill, flex: 1, height: 8, overflow: "hidden" },
}));
