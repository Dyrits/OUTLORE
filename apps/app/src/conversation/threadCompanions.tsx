import type { ContextGauge, ContextPartKind, MissionDetail, ThreadPanel } from "@outlore/contracts";
import { Text, View } from "react-native";
import { effortLabel, harnessLabels, modelLabelOf } from "../foundation/formatting";
import {
  contextLevelOf,
  contextPartLabels,
  contextUseTextOf,
  planLimitsSummaryOf,
  tokenCountOf,
} from "../foundation/labels";
import type { Palette } from "../foundation/palettes";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { Row } from "../quests/questPanel";

/** The colors the gauge's parts are drawn in, from the part filling the bar first. */
const partColorsOf = (colors: Palette): Record<ContextPartKind, string> => ({
  Instructions: colors.ground,
  Journal: colors.violet,
  Lore: colors.accent,
  Messages: colors.success,
  ToolsAndResults: colors.edge,
});

const levelColorsOf = (colors: Palette) =>
  ({ normal: colors.success, reached: colors.danger, warning: colors.warning }) as const;

/** The context gauge: a bar split by what fills the window, and one line per part (thread-panel). */
function ContextMeter({ gauge }: { gauge: ContextGauge }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const partColors = partColorsOf(colors);
  const levelColors = levelColorsOf(colors);
  const level = contextLevelOf(gauge.tokens, gauge.windowTokens);
  return (
    <View accessibilityLabel="Context" style={local.meter}>
      <Text style={[local.meterText, { color: levelColors[level] }]}>{contextUseTextOf(gauge)}</Text>
      <View style={local.bar}>
        {gauge.parts.map((part) => (
          <View
            key={part.kind}
            style={{ backgroundColor: partColors[part.kind], flexGrow: part.tokens, flexShrink: 1, height: 8 }}
          />
        ))}
        <View style={{ flexGrow: Math.max(0, gauge.windowTokens - gauge.tokens), flexShrink: 1 }} />
      </View>
      {gauge.parts.map((part) => (
        <View key={part.kind} style={local.legend}>
          <View style={[local.swatch, { backgroundColor: partColors[part.kind] }]} />
          <Text style={local.legendLabel}>{contextPartLabels[part.kind]}</Text>
          <Text style={local.rowValue}>{tokenCountOf(part.tokens)}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * What a thread runs on: its harness, plan limits, model and effort, and how full its context window is and with what.
 * `panel` is the thread's panel as the host answers it, or null while it is still being read.
 */
export function ThreadCompanions({ panel, thread }: { panel: ThreadPanel | null; thread: MissionDetail["thread"] }) {
  const local = useLocalStyles();
  const modelValue = `${modelLabelOf(thread.model)} · ${effortLabel(thread.effort)}`;
  const harnessValue =
    thread.accountId === null
      ? harnessLabels[thread.harness]
      : `${harnessLabels[thread.harness]} · ${thread.accountLabel}`;
  return (
    <>
      <Row icon="chip" label="Harness" mark={thread.harness} value={harnessValue} />
      {panel !== null && <Row icon="chart" label="Plan limits" value={planLimitsSummaryOf(panel.planLimits)} />}
      <Row icon="model" label="Model" value={modelValue} />
      <View style={local.contextRow}>
        {panel === null || panel.context === null ? (
          <Text style={local.empty}>Context not measured yet</Text>
        ) : (
          <ContextMeter gauge={panel.context} />
        )}
      </View>
    </>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  bar: {
    backgroundColor: colors.controlActive,
    borderRadius: radii.sm,
    flexDirection: "row",
    height: 8,
    overflow: "hidden",
  },
  contextRow: { borderTopColor: colors.border, borderTopWidth: 1 },
  empty: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, padding: 12 },
  legend: { alignItems: "center", flexDirection: "row", gap: 6 },
  legendLabel: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  meter: { gap: 6, padding: 12 },
  meterText: { fontFamily: fonts.sans, fontSize: fontSizes.md },
  rowValue: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  swatch: { borderRadius: 2, height: 10, width: 10 },
}));
