import { StyleSheet, Text, View } from "react-native";
import { chooseIslands, useIslands } from "../foundation/islands";
import { type IslandCanvas, islandCanvases, islandGaps, islandLifts, islandRadii } from "../foundation/islandsRules";
import { useStyles } from "../foundation/styles";
import { Choice } from "../ui/pickers";
import { SettingsRule } from "../ui/settingsRule";
import { Steps } from "../ui/steps";

const canvasLabels = { cool: "Cool glow", flat: "Flat", warm: "Warm glow" } as const satisfies Record<
  IslandCanvas,
  string
>;
const liftLabels = { 0: "None", 0.5: "Faint", 1: "Soft", 2: "Strong", 3: "Deep" } as const satisfies Record<
  (typeof islandLifts)[number],
  string
>;

/** The Islands layout's own settings, shown at once with no reload: the canvas, the gap, the corners, and the lift. */
export function IslandRows() {
  const styles = useStyles();
  const islands = useIslands();
  const steps = <T extends number>(
    label: string,
    options: ReadonlyArray<T>,
    value: T,
    name: (option: T) => string,
    onChange: (option: T) => void,
  ) => {
    // The steps work in text; each is turned back into the option it names.
    const optionOf = (text: string) => options.find((candidate) => String(candidate) === text);
    return (
      <>
        <SettingsRule />
        <View style={local.row}>
          <Text style={[styles.body, local.label]}>{label}</Text>
          <View style={local.steps}>
            <Steps
              accessibilityLabel={label}
              label={(text) => {
                const option = optionOf(text);
                return option === undefined ? text : name(option);
              }}
              onChange={(text) => {
                const option = optionOf(text);
                if (option !== undefined) onChange(option);
              }}
              options={options.map(String)}
              value={String(value)}
            />
          </View>
        </View>
      </>
    );
  };
  return (
    <>
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Canvas · behind the islands</Text>
        <Choice
          accessibilityLabel="Canvas"
          label={(canvas) => canvasLabels[canvas]}
          onChange={(canvas) => chooseIslands({ canvas })}
          options={islandCanvases}
          value={islands.canvas}
        />
      </View>
      {steps("Gap · between the islands", islandGaps, islands.gap, String, (gap) => chooseIslands({ gap }))}
      {steps("Radius · of their corners", islandRadii, islands.radius, String, (radius) => chooseIslands({ radius }))}
      {steps(
        "Lift · the islands' shadow",
        islandLifts,
        islands.lift,
        (lift) => liftLabels[lift],
        (lift) => chooseIslands({ lift }),
      )}
    </>
  );
}

const local = StyleSheet.create({
  label: { flex: 1 },
  row: { alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "space-between" },
  steps: { width: 280 },
});
