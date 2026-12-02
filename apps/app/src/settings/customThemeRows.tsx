import type { ClassicThemeName, GradientType, RealmTheme } from "@outlore/contracts";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles, shuffleCustomTheme } from "../foundation/theme";
import { classicNameOf, type Theme, themeLabels, themeSlugOf, themes } from "../foundation/themeRules";
import { Choice, Steps } from "../ui/pickers";
import { SettingsRule } from "./settingsParts";

type CustomTheme = Extract<RealmTheme, { _tag: "Custom" }>;
type GradientChoice = "Solid" | GradientType;

const hueSteps = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as const;
const fractionSteps = [0, 0.25, 0.5, 0.75, 1] as const;
const hasBackdrop = Platform.OS === "web";
const gradientOptions: ReadonlyArray<GradientChoice> = ["Solid", "Linear", "Radial", "Angular"];

const gradientLabels = {
  Angular: "Angular",
  Linear: "Linear",
  Radial: "Radial",
  Solid: "Solid",
} as const satisfies Record<GradientChoice, string>;

const defaultCustomOf = (base: ClassicThemeName): CustomTheme => ({
  _tag: "Custom",
  base,
  contrast: 0.5,
  gradient: null,
  hue: 215,
  intensity: 0.5,
  texture: 0,
});

const nearestStep = (value: number, options: ReadonlyArray<number>): string => {
  let best = options[0] ?? 0;
  for (const option of options) {
    if (Math.abs(option - value) < Math.abs(best - value)) best = option;
  }
  return String(best);
};

/** Props for the Custom OKLCH theme controls in LookCard. */
export type CustomThemeRowsProps = {
  readonly canUndo: boolean;
  readonly onChange: (next: CustomTheme) => void;
  readonly onUndo: () => void;
  readonly value: CustomTheme;
};

/** Live-preview Custom OKLCH theme controls with Shuffle, Undo, and Reset (CHG-0868). */
export function CustomThemeRows({ canUndo, onChange, onUndo, value }: CustomThemeRowsProps) {
  const styles = useStyles();
  const themed = useThemed();
  const gradientChoice: GradientChoice = value.gradient === null ? "Solid" : value.gradient.type;

  const setGradientChoice = (choice: GradientChoice) => {
    if (choice === "Solid") {
      onChange({ ...value, gradient: null });
      return;
    }
    const stops = value.gradient?.stops ?? [
      { hue: value.hue, position: 0 },
      { hue: (value.hue + 45) % 360, position: 1 },
    ];
    onChange({ ...value, gradient: { angle: value.gradient?.angle ?? 135, stops, type: choice } });
  };

  return (
    <>
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Base palette</Text>
        <Choice
          accessibilityLabel="Base palette"
          label={(slug: Theme) => themeLabels[slug]}
          onChange={(slug: Theme) => onChange({ ...value, base: classicNameOf(slug) })}
          options={themes}
          value={themeSlugOf(value.base)}
        />
      </View>
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Hue</Text>
        <View style={local.steps}>
          <Steps
            accessibilityLabel="Hue"
            label={(text) => `${text}°`}
            onChange={(text) => onChange({ ...value, hue: Number(text) })}
            options={hueSteps.map(String)}
            value={nearestStep(value.hue, hueSteps)}
          />
        </View>
      </View>
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Intensity</Text>
        <View style={local.steps}>
          <Steps
            accessibilityLabel="Intensity"
            label={(text) => `${Math.round(Number(text) * 100)}%`}
            onChange={(text) => onChange({ ...value, intensity: Number(text) })}
            options={fractionSteps.map(String)}
            value={nearestStep(value.intensity, fractionSteps)}
          />
        </View>
      </View>
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Contrast</Text>
        <View style={local.steps}>
          <Steps
            accessibilityLabel="Contrast"
            label={(text) => `${Math.round(Number(text) * 100)}%`}
            onChange={(text) => onChange({ ...value, contrast: Number(text) })}
            options={fractionSteps.map(String)}
            value={nearestStep(value.contrast, fractionSteps)}
          />
        </View>
      </View>
      <SettingsRule />
      {/* Only the web and the desktop draw the backdrop (CHG-0877), so the phone does not offer controls that change nothing. */}
      {hasBackdrop && (
        <>
          <View style={local.row}>
            <Text style={[styles.body, local.label]}>Gradient</Text>
            <Choice
              accessibilityLabel="Gradient"
              label={(option: GradientChoice) => gradientLabels[option]}
              onChange={setGradientChoice}
              options={gradientOptions}
              value={gradientChoice}
            />
          </View>
          <SettingsRule />
          <View style={local.row}>
            <Text style={[styles.body, local.label]}>Texture</Text>
            <View style={local.steps}>
              <Steps
                accessibilityLabel="Texture"
                label={(text) => `${Math.round(Number(text) * 100)}%`}
                onChange={(text) => onChange({ ...value, texture: Number(text) })}
                options={fractionSteps.map(String)}
                value={nearestStep(value.texture, fractionSteps)}
              />
            </View>
          </View>
        </>
      )}
      <SettingsRule />
      <View style={local.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange(shuffleCustomTheme(value.base))}
          style={themed.button}
        >
          <Text style={themed.buttonText}>Shuffle</Text>
        </Pressable>
        {canUndo && (
          <Pressable accessibilityRole="button" onPress={onUndo} style={themed.button}>
            <Text style={themed.buttonText}>Undo</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange(defaultCustomOf(value.base))}
          style={themed.button}
        >
          <Text style={themed.buttonText}>Reset</Text>
        </Pressable>
      </View>
    </>
  );
}

const useThemed = makeThemedStyles((colors) => ({
  button: {
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  buttonText: { color: colors.text, fontSize: 13, fontWeight: "500" },
}));

const local = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  label: { flex: 1 },
  row: { alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "space-between" },
  steps: { width: 280 },
});
