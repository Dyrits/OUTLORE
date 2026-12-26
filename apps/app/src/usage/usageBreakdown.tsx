import type { UsageBreakdown, UsageDimension, UsageFilter, UsageRecord } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { useHasSidebar } from "../foundation/shellContext";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { Count } from "../ui/count";
import { handCursor, isHovered } from "../ui/pointer";
import { ProviderMark } from "../ui/providerMarks";
import {
  compactCountOf,
  dollarsTextOf,
  ownTokensOf,
  shareTextOf,
  tokenTotalsOf,
  type UsageMetric,
  usageCostTextOf,
} from "./usageFormat";
import { dimensionNames, isFilterChosen, recordDetailOf, rowLabelOf } from "./usageLabels";

/** The breakdowns the page offers, in order. Skills are not among them: their usage cannot yet be attributed reliably (budget-control, Reserves usage page). */
const breakdownTabs: ReadonlyArray<UsageDimension> = ["Harness", "Model", "Outpost", "Quest", "Account", "Day"];

/** The tabs of the breakdown: choosing one divides the same usage another way. */
export function BreakdownTabs({
  onChange,
  value,
}: {
  onChange: (dimension: UsageDimension) => void;
  value: UsageDimension;
}) {
  const local = useLocalStyles();
  return (
    <View accessibilityRole="tablist" style={local.tabs}>
      {breakdownTabs.map((dimension) => (
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: dimension === value }}
          aria-selected={dimension === value}
          key={dimension}
          onPress={() => onChange(dimension)}
          style={[local.tab, dimension === value && local.tabSelected]}
        >
          <Text style={[local.tabText, dimension === value && local.tabTextSelected]}>{dimensionNames[dimension]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * One breakdown as a table: each row's name, cost, share of the breakdown's total, and tokens without cache reads.
 * Choosing a row narrows the whole page to it, naming it for its chip; choosing it again lets go.
 */
export function BreakdownTable({
  breakdown,
  filters,
  metric,
  onSelect,
}: {
  breakdown: UsageBreakdown;
  filters: ReadonlyArray<UsageFilter>;
  metric: UsageMetric;
  onSelect: (filter: UsageFilter, label: string) => void;
}) {
  const local = useLocalStyles();
  // A phone has no room for wide number columns beside a name.
  const isWide = useHasSidebar();
  const numberCell = [local.numberCell, !isWide && local.numberCellNarrow];
  const rowGap = !isWide && local.gapNarrow;
  const { dimension, rows } = breakdown;
  if (rows.length === 0) return <Text style={local.empty}>No usage in this period.</Text>;
  return (
    <View>
      <View style={[local.headerRow, rowGap]}>
        <Text numberOfLines={1} style={[local.header, local.nameCell]}>
          {dimensionNames[dimension]}
        </Text>
        <Text style={[local.header, numberCell]}>Cost</Text>
        <Text style={[local.header, numberCell]}>Share</Text>
        <Text accessibilityLabel="Tokens without cache reads" style={[local.header, numberCell]}>
          Tokens
        </Text>
      </View>
      {rows.map((row) => {
        const filter = { dimension, key: row.key } as const;
        const label = rowLabelOf(dimension, row);
        const hasNoPrice = row.amounts.turns > 0 && row.amounts.pricedTurns === 0;
        return (
          <Pressable
            accessibilityLabel={`${label}: ${usageCostTextOf(row.amounts)}, ${shareTextOf(row, breakdown.total, metric)}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isFilterChosen(filters, filter) }}
            aria-pressed={isFilterChosen(filters, filter)}
            key={row.key}
            onPress={() => onSelect(filter, label)}
            style={(state) => [
              local.row,
              rowGap,
              handCursor,
              (isFilterChosen(filters, filter) || isHovered(state)) && local.rowActive,
            ]}
          >
            <View style={[local.nameCell, local.nameRow]}>
              {row.harness !== null && <ProviderMark harness={row.harness} size={16} />}
              <Text numberOfLines={1} style={local.cell}>
                {label}
              </Text>
            </View>
            <Text style={[local.cell, numberCell, hasNoPrice && local.unavailable]}>
              {usageCostTextOf(row.amounts)}
            </Text>
            <Text style={[local.cell, numberCell, hasNoPrice && metric === "Cost" && local.unavailable]}>
              {shareTextOf(row, breakdown.total, metric)}
            </Text>
            <Count
              compact={compactCountOf(ownTokensOf(row.amounts))}
              style={[local.cell, ...numberCell]}
              value={ownTokensOf(row.amounts)}
            />
          </Pressable>
        );
      })}
      {breakdown.hiddenRows > 0 && <Text style={local.hint}>{breakdown.hiddenRows} smaller rows are not shown.</Text>}
    </View>
  );
}

/**
 * One turn behind the selected usage: when, where, on what, and what it used. A narrow window says when in the line
 * under the name rather than in a column of its own.
 */
function RecordRow({ record }: { record: UsageRecord }) {
  const local = useLocalStyles();
  const isWide = useHasSidebar();
  const numberCell = [local.numberCell, !isWide && local.numberCellNarrow];
  const when = new Date(record.endedAt).toLocaleString("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  });
  const where = [
    ...new Set([record.questName ?? "Deleted quest", record.threadTitle ?? ""].filter((part) => part !== "")),
  ];
  const tokens = tokenTotalsOf(record.tokens).withoutCacheReads;
  return (
    <View style={[local.row, !isWide && local.gapNarrow]}>
      {isWide && (
        <Text numberOfLines={1} style={[local.cell, local.timeCell]}>
          {when}
        </Text>
      )}
      <View style={local.nameCell}>
        <Text numberOfLines={1} style={local.cell}>
          {where.join(" · ")}
        </Text>
        <Text numberOfLines={isWide ? 1 : 3} style={local.detail}>
          {isWide ? recordDetailOf(record) : `${when} · ${recordDetailOf(record)}`}
        </Text>
      </View>
      <Text style={[local.cell, numberCell, record.cost === null && local.unavailable]}>
        {record.cost === null ? "Unavailable" : dollarsTextOf(record.cost, !record.isReported)}
      </Text>
      <Count compact={compactCountOf(tokens)} style={[local.cell, ...numberCell]} value={tokens} />
    </View>
  );
}

/** The turns behind the filters, newest first; the rest are counted. */
export function RecordsTable({ hiddenCount, rows }: { hiddenCount: number; rows: ReadonlyArray<UsageRecord> }) {
  const local = useLocalStyles();
  const isWide = useHasSidebar();
  const numberCell = [local.numberCell, !isWide && local.numberCellNarrow];
  return (
    <View accessibilityLabel="Turn records">
      <View style={[local.headerRow, !isWide && local.gapNarrow]}>
        {isWide && <Text style={[local.header, local.timeCell]}>When</Text>}
        <Text style={[local.header, local.nameCell]}>Quest · errand</Text>
        <Text style={[local.header, numberCell]}>Cost</Text>
        <Text accessibilityLabel="Tokens without cache reads" style={[local.header, numberCell]}>
          Tokens
        </Text>
      </View>
      {rows.map((record) => (
        <RecordRow key={record.turnId} record={record} />
      ))}
      {hiddenCount > 0 && <Text style={local.hint}>{hiddenCount} older turns are not shown.</Text>}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  cell: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base },
  detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  empty: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, paddingVertical: 12 },
  gapNarrow: { gap: 8 },
  header: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  headerRow: { alignItems: "center", flexDirection: "row", gap: 12, paddingBottom: 8, paddingHorizontal: 8 },
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  nameCell: { flex: 1, minWidth: 0 },
  nameRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  numberCell: { textAlign: "right", width: 96 },
  numberCellNarrow: { width: 68 },
  row: {
    alignItems: "center",
    borderRadius: radii.md,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 40,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  rowActive: { backgroundColor: colors.controlActive },
  tab: { borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 6 },
  tabSelected: { backgroundColor: colors.controlActive },
  tabs: {
    alignSelf: "flex-start",
    backgroundColor: colors.canvas,
    borderColor: colors.edge,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: "row",
    // Six tabs are wider than a phone: they go onto a second line.
    flexWrap: "wrap",
    padding: 3,
  },
  tabText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  tabTextSelected: { color: colors.text },
  timeCell: { width: 120 },
  unavailable: { color: colors.textMuted },
}));
