import { type HarnessName, harnessNames, type UsageDay } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { handCursor, tooltipOf } from "../ui/pointer";
import { harnessColorOf } from "./usageColors";
import { axisTextOf, metricNames, metricValueOf, type UsageMetric } from "./usageFormat";
import { dayCaptionOf, dayLabelOf } from "./usageLabels";
import { chartScaleOf } from "./usageScale";

/** The stack's order, top to bottom, derived from `harnessNames` with unrecorded turns last. */
const stackOrder: ReadonlyArray<HarnessName | null> = [...harnessNames, null];

const plotHeight = 180;
const axisWidth = 56;
const segmentGap = 2;

/** The labels of the days under the graph: at most this many, evenly spaced. */
const maxDayLabels = 6;

/**
 * The daily graph (budget-control, Reserves usage page): one bar for each local day, stacked by harness, with a value
 * axis from zero and the days under it. A day with turns but no known cost has a grey cap, not an empty column, so it is
 * not mistaken for a day with no usage; choosing a bar selects that day.
 */
export function UsageChart({
  days,
  metric,
  onSelectDay,
  selectedDay,
}: {
  days: ReadonlyArray<UsageDay>;
  metric: UsageMetric;
  onSelectDay: (day: string) => void;
  selectedDay: string | null;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const bars = days.map((day) => {
    const segments = stackOrder.flatMap((harness) => {
      const entry = day.byHarness.find((candidate) => candidate.harness === harness);
      const value = entry === undefined ? 0 : (metricValueOf(entry.amounts, metric) ?? 0);
      return value > 0 ? [{ harness, value }] : [];
    });
    return {
      caption: dayCaptionOf(day, metric),
      day: day.day,
      segments,
      total: segments.reduce((sum, segment) => sum + segment.value, 0),
    };
  });
  const scale = chartScaleOf(Math.max(0, ...bars.map((bar) => bar.total)));
  const labelStep = Math.ceil(days.length / maxDayLabels);
  const isEmpty = days.every((day) => day.byHarness.length === 0);
  return (
    <View accessibilityLabel={`Daily ${metricNames[metric]}`} style={local.chart}>
      <View style={local.plotRow}>
        <View style={local.axis}>
          {scale.ticks.map((tick) => (
            <Text key={tick} style={[local.axisText, { bottom: (tick / scale.top) * plotHeight - 7 }]}>
              {axisTextOf(tick, metric)}
            </Text>
          ))}
        </View>
        <View style={local.plot}>
          {scale.ticks.map((tick) => (
            <View key={tick} style={[local.gridline, { bottom: (tick / scale.top) * plotHeight }]} />
          ))}
          <View style={local.bars}>
            {bars.map((bar) => (
              <Pressable
                accessibilityLabel={bar.caption.text}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedDay === bar.day }}
                aria-pressed={selectedDay === bar.day}
                key={bar.day}
                onPress={() => onSelectDay(bar.day)}
                style={[local.bar, handCursor, selectedDay === bar.day && local.barSelected]}
                {...tooltipOf(bar.caption.text)}
              >
                <View style={local.stack}>
                  {bar.caption.hasGap && <View style={local.gap} />}
                  {bar.segments.map((segment, index) => {
                    // A lower segment gives up the space above it, so the column still ends where its total is.
                    const height = (segment.value / scale.top) * plotHeight;
                    return (
                      <View
                        key={String(segment.harness)}
                        style={[
                          index === 0 && local.cap,
                          {
                            backgroundColor: harnessColorOf(segment.harness, colors),
                            height: Math.max(2, index === 0 ? height : height - segmentGap),
                          },
                        ]}
                      />
                    );
                  })}
                </View>
              </Pressable>
            ))}
          </View>
          {isEmpty && <Text style={local.empty}>No usage in this period.</Text>}
        </View>
      </View>
      <View style={local.daysRow}>
        <View style={{ width: axisWidth }} />
        <View style={local.days}>
          {days.map((day, index) => (
            <View key={day.day} style={local.dayCell}>
              {index % labelStep === 0 && <Text style={local.dayText}>{dayLabelOf(day.day)}</Text>}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  axis: { height: plotHeight, width: axisWidth },
  axisText: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    position: "absolute",
    right: 12,
  },
  bar: { alignItems: "center", flex: 1, justifyContent: "flex-end" },
  barSelected: { backgroundColor: colors.controlActive, borderRadius: radii.sm },
  bars: { alignItems: "flex-end", flexDirection: "row", gap: 2, height: plotHeight },
  // The data end of a column is rounded; the baseline end is square.
  cap: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  chart: { gap: 6 },
  dayCell: { alignItems: "center", flex: 1 },
  days: { flex: 1, flexDirection: "row", gap: 2 },
  daysRow: { flexDirection: "row" },
  dayText: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    // The label is wider than its day: it is centred on it and overflows into the empty cells beside.
    textAlign: "center",
    width: 60,
  },
  empty: {
    alignSelf: "center",
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    position: "absolute",
    top: plotHeight / 2 - 8,
  },
  // Turns on this day have no known cost: a thin grey cap on the column.
  gap: { backgroundColor: colors.borderStrong, height: 3, marginBottom: 1 },
  gridline: { backgroundColor: colors.border, height: 1, left: 0, position: "absolute", right: 0 },
  plot: { flex: 1, height: plotHeight },
  plotRow: { flexDirection: "row" },
  stack: { gap: segmentGap, maxWidth: 24, width: "70%" },
}));
