import type { ContextGauge, ContextPartKind, ThreadPanel } from "@outlore/contracts";
import { Text, View } from "react-native";
import { percentOf } from "../foundation/countLabels";
import { contextLevelOf, contextPartLabels, contextTokensTextOf, tokenCountOf } from "../foundation/labels";
import type { Palette } from "../foundation/palettes";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { Group } from "../quests/panelRows";

/** The colors the gauge's parts are drawn in, from the part filling the bar first. */
const partColorsOf = (colors: Palette): Record<ContextPartKind, string> => ({
  Instructions: colors.textMuted,
  Journal: colors.violet,
  Lore: colors.accent,
  Messages: colors.success,
  ToolsAndResults: colors.borderStrong,
});

const levelColorsOf = (colors: Palette) =>
  ({ normal: colors.text, reached: colors.dangerText, warning: colors.warning }) as const;

/** The context gauge: how much of the window is used, a bar split by what fills it, and each part's share of it. */
function ContextMeter({ gauge }: { gauge: ContextGauge }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const partColors = partColorsOf(colors);
  const level = contextLevelOf(gauge.tokens, gauge.windowTokens);
  const tone = { color: levelColorsOf(colors)[level] };
  return (
    <View accessibilityLabel="Context" style={local.meter}>
      <View style={local.heading}>
        <Text style={[local.tokens, tone]}>{contextTokensTextOf(gauge)}</Text>
        <Text style={[local.percent, tone]}>{percentOf(gauge.tokens, gauge.windowTokens)}%</Text>
      </View>
      <View style={local.bar}>
        {gauge.parts.map((part) => (
          <View
            key={part.kind}
            style={{ backgroundColor: partColors[part.kind], flexGrow: part.tokens, flexShrink: 1, height: 8 }}
          />
        ))}
        <View style={{ flexGrow: Math.max(0, gauge.windowTokens - gauge.tokens), flexShrink: 1 }} />
      </View>
      <View style={local.legend}>
        {gauge.parts.map((part) => (
          <View key={part.kind} style={local.entry}>
            <View style={[local.swatch, { backgroundColor: partColors[part.kind] }]} />
            <Text style={local.part}>
              {contextPartLabels[part.kind]} {tokenCountOf(part.tokens)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The thread's context card; `panel` is null while the host is still being asked. */
export function ContextCard({ panel }: { panel: ThreadPanel | null }) {
  const local = useLocalStyles();
  return (
    <Group label="Context used">
      {panel === null || panel.context === null ? (
        <Text style={local.empty}>Not measured yet</Text>
      ) : (
        <ContextMeter gauge={panel.context} />
      )}
    </Group>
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
  empty: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, padding: 14 },
  entry: { alignItems: "center", flexDirection: "row", gap: 5 },
  heading: { alignItems: "baseline", flexDirection: "row", gap: 8, justifyContent: "space-between" },
  legend: { columnGap: 12, flexDirection: "row", flexWrap: "wrap", rowGap: 4 },
  meter: { gap: 10, padding: 14 },
  part: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  percent: { fontFamily: fonts.sans, fontSize: fontSizes.sm },
  swatch: { borderRadius: 2, height: 8, width: 8 },
  tokens: { flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
}));
