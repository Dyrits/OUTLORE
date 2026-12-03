import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useStyles } from "../../foundation/styles";
import { makeThemedStyles, outlineOf, shuffleCustomTheme } from "../../foundation/theme";
import { classicNameOf, type Theme, themeLabels, themeSlugOf, themes } from "../../foundation/themeRules";
import { Choice } from "../../ui/pickers";
import { SettingsRule } from "../../ui/settingsRule";
import { Steps } from "../../ui/steps";
import { BackdropPreview } from "./backdropPreview";
import { CustomGradientRows } from "./customGradientRows";
import { HueField } from "./hueField";
import {
  type CustomSetting,
  type CustomTheme,
  chooseGradient,
  defaultCustomThemeOf,
  fractionSteps,
  type GradientChoice,
  gradientChoiceOf,
  gradientChoices,
  hueLabelOf,
  isCustomSettingDefault,
  nearestStep,
  percentLabelOf,
  resetCustomSetting,
  setCustomHue,
} from "./themeEditorRules";

const hasBackdrop = Platform.OS === "web";
const fractionOptions = fractionSteps.map(String);

const gradientLabels = {
  Angular: "Angular",
  Linear: "Linear",
  Radial: "Radial",
  Solid: "Solid",
} as const satisfies Record<GradientChoice, string>;

const fractionValueLabelOf = (text: string): string => percentLabelOf(Number(text));

const fractionTickLabelOf = (text: string): string => {
  const percent = Math.round(Number(text) * 100);
  return percent % 50 === 0 ? `${percent}%` : "";
};

/** Props for the Custom OKLCH theme controls in LookCard. */
export type CustomThemeRowsProps = {
  readonly canUndo: boolean;
  readonly onChange: (next: CustomTheme) => void;
  readonly onUndo: () => void;
  readonly value: CustomTheme;
};

/** Live-preview Custom OKLCH theme controls with Shuffle, Undo, per-setting Reset, and Reset (CHG-0868, CHG-0880). */
export function CustomThemeRows({ canUndo, onChange, onUndo, value }: CustomThemeRowsProps) {
  const styles = useStyles();
  const themed = useThemed();
  const gradientChoice = gradientChoiceOf(value);

  const resetControlOf = (setting: CustomSetting, label: string) =>
    isCustomSettingDefault(value, setting) ? null : (
      <Pressable
        accessibilityLabel={`Reset ${label.toLowerCase()}`}
        accessibilityRole="button"
        onPress={() => onChange(resetCustomSetting(value, setting))}
      >
        <Text style={themed.reset}>Reset</Text>
      </Pressable>
    );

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
        <View style={local.labelGroup}>
          <Text style={styles.body}>Hue · {hueLabelOf(value.hue)}</Text>
          {resetControlOf("hue", "Hue")}
        </View>
        <View style={local.steps}>
          <HueField hue={value.hue} label="Hue" onChange={(hue) => onChange(setCustomHue(value, hue))} />
        </View>
      </View>
      <SettingsRule />
      <View style={local.row}>
        <View style={local.labelGroup}>
          <Text style={styles.body}>Intensity · {percentLabelOf(value.intensity)}</Text>
          {resetControlOf("intensity", "Intensity")}
        </View>
        <View style={local.steps}>
          <Steps
            accessibilityLabel="Intensity"
            label={fractionTickLabelOf}
            onChange={(text) => onChange({ ...value, intensity: Number(text) })}
            options={fractionOptions}
            value={String(nearestStep(value.intensity, fractionSteps))}
            valueLabel={fractionValueLabelOf}
          />
        </View>
      </View>
      <SettingsRule />
      <View style={local.row}>
        <View style={local.labelGroup}>
          <Text style={styles.body}>Contrast · {percentLabelOf(value.contrast)}</Text>
          {resetControlOf("contrast", "Contrast")}
        </View>
        <View style={local.steps}>
          <Steps
            accessibilityLabel="Contrast"
            label={fractionTickLabelOf}
            onChange={(text) => onChange({ ...value, contrast: Number(text) })}
            options={fractionOptions}
            value={String(nearestStep(value.contrast, fractionSteps))}
            valueLabel={fractionValueLabelOf}
          />
        </View>
      </View>
      {/* Only the web and the desktop draw the backdrop (CHG-0877), so the phone does not offer controls that change nothing. */}
      {hasBackdrop && (
        <>
          <SettingsRule />
          <BackdropPreview />
          <View style={local.row}>
            <View style={local.labelGroup}>
              <Text style={styles.body}>Gradient</Text>
              {resetControlOf("gradient", "Gradient")}
            </View>
            <Choice
              accessibilityLabel="Gradient"
              label={(option: GradientChoice) => gradientLabels[option]}
              onChange={(choice) => onChange(chooseGradient(value, choice))}
              options={gradientChoices}
              value={gradientChoice}
            />
          </View>
          <CustomGradientRows onChange={onChange} value={value} />
          <SettingsRule />
          <View style={local.row}>
            <View style={local.labelGroup}>
              <Text style={styles.body}>Texture · {percentLabelOf(value.texture)}</Text>
              {resetControlOf("texture", "Texture")}
            </View>
            <View style={local.steps}>
              <Steps
                accessibilityLabel="Texture"
                label={fractionTickLabelOf}
                onChange={(text) => onChange({ ...value, texture: Number(text) })}
                options={fractionOptions}
                value={String(nearestStep(value.texture, fractionSteps))}
                valueLabel={fractionValueLabelOf}
              />
            </View>
          </View>
        </>
      )}
      <SettingsRule />
      <View style={local.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange(shuffleCustomTheme(value.base, Math.random()))}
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
          onPress={() => onChange(defaultCustomThemeOf(value.base))}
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
    ...outlineOf(colors),
    backgroundColor: colors.control,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  buttonText: { color: colors.text, fontSize: 13, fontWeight: "500" },
  reset: { color: colors.accentText, fontSize: 12, fontWeight: "500" },
}));

const local = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" },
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
