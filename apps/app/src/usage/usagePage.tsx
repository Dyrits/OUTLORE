import type { UsageDimension, UsageFilter, UsagePeriod } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useHasSidebar } from "../foundation/shellContext";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { PageHeading } from "../ui/pageHeading";
import { Choice } from "../ui/pickers";
import { budgetLinesOf } from "./usageAllowanceLabels";
import { Budgets, PlanLimits } from "./usageAllowances";
import { BreakdownTable, BreakdownTabs, RecordsTable } from "./usageBreakdown";
import { UsageChart } from "./usageChart";
import { Estimates, FilterChips, RangeFields } from "./usageControls";
import { metricNames, startedTextOf, type UsageMetric, updatedTextOf } from "./usageFormat";
import { type ChosenFilter, dayLabelOf, noticeOf } from "./usageLabels";
import {
  periodOfChoice,
  periodOfRange,
  type RangeChoice,
  rangeChoiceOf,
  rangeChoices,
  toggledFiltersOf,
} from "./usageScale";
import { UsageStats } from "./usageStats";
import { useUsageStyles } from "./usageStyles";
import { HarnessLegend, UsageTotals } from "./usageSummary";

const metrics: ReadonlyArray<UsageMetric> = ["Cost", "Tokens"];

/**
 * The Reserves usage page (budget-control, Reserves usage page): what Outlore's turns used, divided by harness,
 * Companion (model), outpost, and quest, over the last 7 or 30 days or a range, as cost or tokens. Choosing a row, a
 * harness, or a day narrows the totals and the turn records to it, and leaves the other rows in view to choose instead.
 */
/** The report's body: scrolling on a page of its own, plain where a Workshop section already scrolls. */
function Body({ children, isEmbedded }: { children: ReactNode; isEmbedded: boolean }) {
  const local = useLocalStyles();
  const hasSidebar = useHasSidebar();
  return isEmbedded ? (
    <View style={local.content}>{children}</View>
  ) : (
    <ScrollView contentContainerStyle={[local.content, local.padded, !hasSidebar && local.paddedNarrow]}>
      {children}
    </ScrollView>
  );
}

/** Displays spending, token usage, and plan allowances across a chosen period and filters. */
export function UsageScreen({ client, isEmbedded = false }: { client: ServiceClient; isEmbedded?: boolean }) {
  const local = useLocalStyles();
  const shared = useUsageStyles();
  // With the sidebar the figures sit side by side; a phone shows the cost, then what is left, then the graph.
  const isWide = useHasSidebar();
  const [period, setPeriod] = useState<UsagePeriod>({ _tag: "Days", days: 30 });
  const [isCustom, setIsCustom] = useState(false);
  const [range, setRange] = useState({ from: "", to: "" });
  const [metric, setMetric] = useState<UsageMetric>("Cost");
  const [dimension, setDimension] = useState<UsageDimension>("Harness");
  const [filters, setFilters] = useState<ReadonlyArray<ChosenFilter>>([]);
  const { data, error } = useServiceQuery(client, {
    _tag: "ReadUsage",
    filters: filters.map(({ dimension, key }) => ({ dimension, key })),
    period,
  });
  const { data: global } = useServiceQuery(client, { _tag: "ReadBudget", missionId: null });
  const { data: accounts } = useServiceQuery(client, { _tag: "ReadAccountBudgets" });
  const budgets = budgetLinesOf(global, accounts ?? []);
  // A refused read leaves the report of the period before on hand; it is not shown under the period that was refused.
  const report = error === null ? data : null;
  const choose = (choice: RangeChoice) => {
    setIsCustom(choice === "Custom");
    // The custom days start as the days on show, so the owner edits a range rather than writing one.
    if (choice === "Custom" && report !== null) setRange({ from: report.period.firstDay, to: report.period.lastDay });
    if (choice !== "Custom") setPeriod(periodOfChoice(choice));
  };
  const typeRange = (from: string, to: string) => {
    setRange({ from, to });
    const next = periodOfRange(from, to);
    if (next !== null) setPeriod(next);
  };
  const select = (filter: UsageFilter, label: string) =>
    setFilters((current) => toggledFiltersOf(current, { ...filter, label }));
  const breakdown = report?.breakdowns.find((candidate) => candidate.dimension === dimension);
  const notice = report === null ? null : noticeOf(report.gaps);
  const measure = (
    <Choice<UsageMetric>
      accessibilityLabel="Measure"
      isSegmented
      label={(option) => option}
      onChange={setMetric}
      options={metrics}
      value={metric}
    />
  );
  const chosenDay = filters.find((filter) => filter.dimension === "Day")?.key ?? null;
  const chart = report !== null && (
    <View style={[shared.card, local.chart]}>
      <View style={local.chartTitle}>
        <Text accessibilityRole="header" style={shared.heading}>
          Daily {metricNames[metric]}
        </Text>
        {!isWide && measure}
        <Pressable accessibilityRole="button" onPress={() => setDimension("Day")}>
          <Text style={local.link}>View daily data</Text>
        </Pressable>
      </View>
      <HarnessLegend filters={filters} metric={metric} onSelect={select} report={report} />
      <UsageChart
        days={report.days}
        metric={metric}
        onSelectDay={(day) => select({ dimension: "Day", key: day }, dayLabelOf(day))}
        selectedDay={chosenDay}
      />
    </View>
  );
  const allowances = (
    <>
      <PlanLimits accounts={accounts ?? []} />
      <Budgets isGlobalBudgetSet={budgets.isGlobalBudgetSet} lines={budgets.lines} />
    </>
  );
  return (
    <View style={isEmbedded ? null : local.page}>
      <Body isEmbedded={isEmbedded}>
        <View style={local.top}>
          {!isEmbedded && (
            <View style={local.title}>
              <PageHeading line="Usage, budgets and what your plans report." title={isWide ? "Reserves" : null} />
            </View>
          )}
          <View style={local.controls}>
            {isWide && measure}
            <Choice<RangeChoice>
              accessibilityLabel="Period"
              isSegmented
              label={(option) => option}
              onChange={choose}
              options={rangeChoices}
              value={rangeChoiceOf(period, isCustom)}
            />
          </View>
        </View>
        {isCustom && <RangeFields from={range.from} onChange={typeRange} to={range.to} />}
        {error !== null && <Text style={local.invalid}>{error}</Text>}
        {notice !== null && (
          <View accessibilityLabel="Partial data" style={local.notice}>
            <Text style={local.noticeText}>{notice}</Text>
          </View>
        )}
        {report !== null && (
          <>
            <FilterChips
              filters={filters}
              onClear={(filter) => setFilters((current) => toggledFiltersOf(current, filter))}
              onClearAll={() => setFilters([])}
            />
            <UsageStats
              budgets={global === null || accounts === null ? null : budgets.lines}
              chosenDay={chosenDay}
              isWide={isWide}
              period={period}
              report={report}
            />
          </>
        )}
        {isWide ? (
          // The graph takes the room, with what is left to spend beside it; on a narrower window that goes under it.
          <View style={local.columns}>
            {report !== null && <View style={local.main}>{chart}</View>}
            <View style={local.side}>{allowances}</View>
          </View>
        ) : (
          <>
            {allowances}
            {chart}
          </>
        )}
        {report !== null && (
          <>
            <View style={shared.section}>
              <Text accessibilityRole="header" style={shared.heading}>
                Totals
              </Text>
              <View style={shared.card}>
                <UsageTotals report={report} />
              </View>
            </View>
            <View style={shared.section}>
              <Text accessibilityRole="header" style={shared.heading}>
                Breakdown
              </Text>
              <BreakdownTabs onChange={setDimension} value={dimension} />
              {breakdown !== undefined && (
                <BreakdownTable breakdown={breakdown} filters={filters} metric={metric} onSelect={select} />
              )}
            </View>
            {filters.length > 0 && (
              <View style={shared.section}>
                <Text accessibilityRole="header" style={shared.heading}>
                  Turn records
                </Text>
                <RecordsTable hiddenCount={report.records.hiddenCount} rows={report.records.rows} />
              </View>
            )}
            <Text style={shared.meta}>
              {report.startedAt === null
                ? "No usage has been collected yet."
                : `Collection started ${startedTextOf(report.startedAt)} · Updated ${updatedTextOf(report.updatedAt ?? report.startedAt)}`}
            </Text>
            <Estimates />
          </>
        )}
      </Body>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  chart: { flexGrow: 1, gap: 12 },
  chartTitle: { alignItems: "center", columnGap: 12, flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  columns: { flexDirection: "row", flexWrap: "wrap", gap: 18 },
  content: { gap: 18, width: "100%" },
  controls: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8 },
  invalid: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.md },
  link: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md },
  main: { flexBasis: 560, flexGrow: 3, flexShrink: 1, minWidth: 0 },
  notice: { backgroundColor: colors.control, borderRadius: radii.lg, paddingHorizontal: 16, paddingVertical: 14 },
  noticeText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md },
  padded: { padding: 28 },
  paddedNarrow: { padding: 12 },
  page: { backgroundColor: colors.page, flex: 1 },
  side: { flexBasis: 280, flexGrow: 1, gap: 18, minWidth: 0 },
  title: { flex: 1, minWidth: 260 },
  top: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 12 },
}));
