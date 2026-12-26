import { StyleSheet, View } from "react-native";
import { chooseIslands, useIslands } from "../foundation/islands";
import { type IslandCanvas, islandCanvases, islandGaps, islandLifts, islandRadii } from "../foundation/islandsRules";
import { Choice } from "../ui/pickers";
import { Steps } from "../ui/steps";
import { SettingsRow } from "./settingsRows";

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
  const islands = useIslands();
  const steps = <T extends number>(
    title: string,
    summary: string,
    options: ReadonlyArray<T>,
    value: T,
    name: (option: T) => string,
    onChange: (option: T) => void,
  ) => {
    // The steps work in text; each is turned back into the option it names.
    const optionOf = (text: string) => options.find((candidate) => String(candidate) === text);
    return (
      <SettingsRow summary={summary} title={title}>
        <View style={local.steps}>
          <Steps
            accessibilityLabel={title}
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
      </SettingsRow>
    );
  };
  return (
    <>
      <SettingsRow summary="Behind the islands" title="Canvas">
        <Choice
          accessibilityLabel="Canvas"
          label={(canvas) => canvasLabels[canvas]}
          onChange={(canvas) => chooseIslands({ canvas })}
          options={islandCanvases}
          value={islands.canvas}
        />
      </SettingsRow>
      {steps("Gap", "Between the islands", islandGaps, islands.gap, String, (gap) => chooseIslands({ gap }))}
      {steps("Radius", "Of their corners", islandRadii, islands.radius, String, (radius) => chooseIslands({ radius }))}
      {steps(
        "Lift",
        "The islands' shadow",
        islandLifts,
        islands.lift,
        (lift) => liftLabels[lift],
        (lift) => chooseIslands({ lift }),
      )}
    </>
  );
}

const local = StyleSheet.create({ steps: { width: 280 } });
