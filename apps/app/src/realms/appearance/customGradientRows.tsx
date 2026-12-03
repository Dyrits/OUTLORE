import { Pressable, StyleSheet, Text, View } from "react-native";
import { useStyles } from "../../foundation/styles";
import { makeThemedStyles } from "../../foundation/theme";
import { Choice } from "../../ui/pickers";
import { SettingsRule } from "../../ui/settingsRule";
import { Steps } from "../../ui/steps";
import { HueField } from "./hueField";
import {
  angleSteps,
  type CustomTheme,
  defaultCustomValues,
  type GradientStopCount,
  gradientStopCounts,
  hueLabelOf,
  isCustomSettingDefault,
  isGradientStopDefault,
  lightnessLabelOf,
  lightnessSteps,
  nearestHueStep,
  nearestStep,
  percentLabelOf,
  resetCustomSetting,
  resetGradientStop,
  setGradientAngle,
  setGradientStopCount,
  setGradientStopHue,
  setGradientStopLightness,
} from "./themeEditorRules";

const stopCountOptions: ReadonlyArray<"2" | "3"> = gradientStopCounts.map((count) => (count === 3 ? "3" : "2"));
const stopCountLabels = { "2": "2 stops", "3": "3 stops" } as const satisfies Record<"2" | "3", string>;
const angleOptions = angleSteps.map(String);
const lightnessOptions: ReadonlyArray<string> = ["auto", ...lightnessSteps.map(String)];

const majorDegreeLabelOf = (text: string): string => {
  const degrees = Number(text);
  return degrees % 90 === 0 ? `${degrees}°` : "";
};

const angleValueLabelOf = (text: string): string => hueLabelOf(Number(text));
const lightnessValueLabelOf = (text: string): string => (text === "auto" ? "Auto" : percentLabelOf(Number(text)));

const lightnessTickLabelOf = (text: string): string => {
  if (text === "auto") return "Auto";
  const percent = Math.round(Number(text) * 100);
  return percent === 30 || percent === 50 || percent === 70 || percent === 90 ? `${percent}%` : "";
};

/** Props for the Custom theme's gradient controls (angle, stop count, and per-stop hue and lightness). */
export type CustomGradientRowsProps = {
  readonly onChange: (next: CustomTheme) => void;
  readonly value: CustomTheme;
};

/** Gradient controls shown whenever a Custom theme uses a Linear, Radial, or Angular backdrop. */
export function CustomGradientRows({ onChange, value }: CustomGradientRowsProps) {
  const styles = useStyles();
  const themed = useThemed();
  const gradient = value.gradient;
  if (gradient === null) return null;

  const stopCount: "2" | "3" = gradient.stops.length === 3 ? "3" : "2";
  const angle = gradient.angle ?? defaultCustomValues.angle;

  return (
    <>
      {gradient.type !== "Radial" && (
        <>
          <SettingsRule />
          <View style={local.row}>
            <View style={local.labelGroup}>
              <Text style={styles.body}>Angle · {hueLabelOf(angle)}</Text>
              {!isCustomSettingDefault(value, "angle") && (
                <Pressable
                  accessibilityLabel="Reset angle"
                  accessibilityRole="button"
                  onPress={() => onChange(resetCustomSetting(value, "angle"))}
                >
                  <Text style={themed.reset}>Reset</Text>
                </Pressable>
              )}
            </View>
            <View style={local.steps}>
              <Steps
                accessibilityLabel="Gradient angle"
                label={majorDegreeLabelOf}
                onChange={(text) => onChange(setGradientAngle(value, Number(text)))}
                options={angleOptions}
                value={String(nearestHueStep(angle, angleSteps))}
                valueLabel={angleValueLabelOf}
              />
            </View>
          </View>
        </>
      )}
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Gradient stops</Text>
        <Choice
          accessibilityLabel="Gradient stops"
          label={(choice) => stopCountLabels[choice]}
          onChange={(choice) => {
            const count: GradientStopCount = choice === "3" ? 3 : 2;
            onChange(setGradientStopCount(value, count));
          }}
          options={stopCountOptions}
          value={stopCount}
        />
      </View>
      {gradient.stops.map((stop, index) => {
        const stopNumber = index + 1;
        const lightnessValue =
          stop.lightness === undefined ? "auto" : String(nearestStep(stop.lightness, lightnessSteps));
        return (
          <View key={`stop-${stopNumber}`}>
            <SettingsRule />
            <View style={local.row}>
              <View style={local.labelGroup}>
                <Text style={styles.body}>
                  Stop {stopNumber} hue · {hueLabelOf(stop.hue)}
                </Text>
                {!isGradientStopDefault(value, index) && (
                  <Pressable
                    accessibilityLabel={`Reset stop ${stopNumber}`}
                    accessibilityRole="button"
                    onPress={() => onChange(resetGradientStop(value, index))}
                  >
                    <Text style={themed.reset}>Reset</Text>
                  </Pressable>
                )}
              </View>
              <View style={local.steps}>
                <HueField
                  hue={stop.hue}
                  label={`Stop ${stopNumber} hue`}
                  onChange={(hue) => onChange(setGradientStopHue(value, index, hue))}
                />
              </View>
            </View>
            <SettingsRule />
            <View style={local.row}>
              <Text style={[styles.body, local.label]}>
                Stop {stopNumber} lightness · {lightnessLabelOf(stop.lightness)}
              </Text>
              <View style={local.steps}>
                <Steps
                  accessibilityLabel={`Stop ${stopNumber} lightness`}
                  label={lightnessTickLabelOf}
                  onChange={(text) =>
                    onChange(setGradientStopLightness(value, index, text === "auto" ? null : Number(text)))
                  }
                  options={lightnessOptions}
                  value={lightnessValue}
                  valueLabel={lightnessValueLabelOf}
                />
              </View>
            </View>
          </View>
        );
      })}
    </>
  );
}

const useThemed = makeThemedStyles((colors) => ({
  reset: { color: colors.accentText, fontSize: 12, fontWeight: "500" },
}));

const local = StyleSheet.create({
  label: { flexGrow: 1, flexShrink: 1, minWidth: 120 },
  labelGroup: {
    alignItems: "center",
    flexDirection: "row",
    flexGrow: 1,
    flexShrink: 1,
    flexWrap: "wrap",
    gap: 8,
    minWidth: 120,
  },
  row: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between" },
  steps: { flexGrow: 1, flexShrink: 1, maxWidth: 280, minWidth: 200 },
});
