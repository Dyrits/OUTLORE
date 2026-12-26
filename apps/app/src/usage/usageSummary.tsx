import type { UsageFilter, UsageReport } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { Count } from "../ui/count";
import { handCursor } from "../ui/pointer";
import { ProviderMark } from "../ui/providerMarks";
import { harnessColorOf } from "./usageColors";
import {
  compactCountOf,
  metricValueOf,
  ownTokensOf,
  shareCaptionOf,
  tokenTotalsOf,
  type UsageMetric,
  usageCostTextOf,
} from "./usageFormat";
import { harnessNameOf, isFilterChosen } from "./usageLabels";

/**
 * The harnesses over the graph, naming its colors: each with its cost or tokens, share and token count; choosing one
 * narrows the page to it, as choosing its row in the breakdown does. The others stay in view to choose instead.
 */
export function HarnessLegend({
  filters,
  metric,
  onSelect,
  report,
}: {
  filters: ReadonlyArray<UsageFilter>;
  metric: UsageMetric;
  onSelect: (filter: UsageFilter, label: string) => void;
  report: UsageReport;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const breakdown = report.breakdowns.find((candidate) => candidate.dimension === "Harness");
  if (breakdown === undefined || breakdown.rows.length === 0) return null;
  return (
    <View style={local.legend}>
      {breakdown.rows.map((row) => {
        const filter = { dimension: "Harness", key: row.key } as const;
        const label = harnessNameOf(row.harness);
        const tokens = ownTokensOf(row.amounts);
        return (
          <Pressable
            accessibilityLabel={`${label}: ${usageCostTextOf(row.amounts)}, ${compactCountOf(tokens)} tokens`}
            accessibilityRole="button"
            accessibilityState={{ selected: isFilterChosen(filters, filter) }}
            aria-pressed={isFilterChosen(filters, filter)}
            key={row.key}
            onPress={() => onSelect(filter, label)}
            style={[local.harness, handCursor, isFilterChosen(filters, filter) && local.harnessSelected]}
          >
            <View style={local.harnessLine}>
              <View style={[local.dot, { backgroundColor: harnessColorOf(row.harness, colors) }]} />
              {row.harness !== null && <ProviderMark harness={row.harness} size={16} />}
              <Text style={local.harnessName}>{label}</Text>
              <Text style={local.harnessCost}>
                {metric === "Cost"
                  ? usageCostTextOf(row.amounts)
                  : compactCountOf(metricValueOf(row.amounts, "Tokens") ?? 0)}
              </Text>
            </View>
            <Count
              compact={shareCaptionOf(row, breakdown.total, metric)}
              style={local.caption}
              unit="tokens without cache reads"
              value={tokens}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

/** One figure of the totals: its name above its shortened value, "No usage" for an empty period, "Unavailable" when not known. */
function Figure({
  isEmpty,
  label,
  unit = "tokens",
  value,
}: {
  isEmpty: boolean;
  label: string;
  unit?: string;
  value: number | null;
}) {
  const local = useLocalStyles();
  return (
    <View style={local.figure}>
      <Text style={local.caption}>{label}</Text>
      {isEmpty ? (
        <Text style={[local.figureValue, local.unavailable]}>No usage</Text>
      ) : value === null ? (
        <Text style={[local.figureValue, local.unavailable]}>Unavailable</Text>
      ) : (
        <Count compact={compactCountOf(value)} style={local.figureValue} unit={unit} value={value} />
      )}
    </View>
  );
}

/**
 * The totals under the graph (budget-control, Reserves usage page): tokens without cache reads and processed with
 * them, the parts, and the messages sent and replies completed. Cached input is cache reads, which can outnumber the
 * rest because a conversation's context is read again with each turn. When every turn's token record is empty the
 * harness reported no counts, and the totals say so instead of showing zeros.
 */
export function UsageTotals({ report }: { report: UsageReport }) {
  const local = useLocalStyles();
  const isEmpty = report.amounts.turns === 0;
  const areTokensUnreported = !isEmpty && report.gaps.emptyTokenTurns === report.amounts.turns;
  const totals = tokenTotalsOf(report.amounts.tokens);
  const figure = (value: number) => (areTokensUnreported ? null : value);
  return (
    <View style={local.figures}>
      <Figure isEmpty={isEmpty} label="Tokens without cache reads" value={figure(totals.withoutCacheReads)} />
      <Figure isEmpty={isEmpty} label="Processed tokens with cache reads" value={figure(totals.processed)} />
      <Figure isEmpty={isEmpty} label="Cached input" value={figure(totals.cachedInput)} />
      <Figure isEmpty={isEmpty} label="Uncached input" value={figure(totals.uncachedInput)} />
      <Figure isEmpty={isEmpty} label="Cache creation" value={figure(totals.cacheCreation)} />
      <Figure isEmpty={isEmpty} label="Output" value={figure(totals.output)} />
      <Figure isEmpty={false} label="User messages" unit="messages" value={report.messages?.user ?? null} />
      <Figure isEmpty={false} label="Assistant replies" unit="replies" value={report.messages?.assistant ?? null} />
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  caption: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  dot: { borderRadius: radii.pill, height: 8, width: 8 },
  figure: { gap: 4, minWidth: 140 },
  figures: { columnGap: 28, flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
  figureValue: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xl, fontWeight: "500" },
  harness: { borderRadius: radii.md, gap: 2, paddingHorizontal: 8, paddingVertical: 4 },
  harnessCost: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
  harnessLine: { alignItems: "center", flexDirection: "row", gap: 8 },
  harnessName: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md },
  harnessSelected: { backgroundColor: colors.controlActive },
  legend: { columnGap: 8, flexDirection: "row", flexWrap: "wrap", rowGap: 4 },
  unavailable: { color: colors.textMuted },
}));
