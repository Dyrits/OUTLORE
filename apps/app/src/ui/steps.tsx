import { Pressable, Text, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, outlineOf } from "../foundation/theme";
import { radioGroupKeysOf, radioTabStopOf } from "./radioKeys";

/** One step on an ordered scale, such as effort: a line with a stop per option and the chosen one filled. */
export function Steps<T extends string>({
  accessibilityLabel,
  options,
  value,
  label,
  valueLabel = label,
  onChange,
}: {
  accessibilityLabel: string;
  options: ReadonlyArray<T>;
  value: T;
  /** The text under a stop, which may be left empty to keep the scale uncrowded. */
  label: (option: T) => string;
  /** A stop's full name for assistive technology; the text under it by default. */
  valueLabel?: (option: T) => string;
  onChange: (option: T) => void;
}) {
  const local = useLocalStyles();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radiogroup"
      style={local.steps}
      {...radioGroupKeysOf(options, onChange)}
    >
      <View style={[local.stepsLine, { left: `${50 / options.length}%`, right: `${50 / options.length}%` }]} />
      <View style={local.stepsRow}>
        {options.map((option, index) => {
          const isSelected = option === value;
          return (
            <Pressable
              accessibilityLabel={valueLabel(option)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              aria-checked={isSelected}
              key={option}
              onPress={() => onChange(option)}
              style={local.step}
              {...radioTabStopOf(index, options.indexOf(value))}
            >
              <View style={isSelected ? local.knob : local.tick} />
              <Text numberOfLines={1} style={[local.stepText, isSelected && local.stepTextSelected]}>
                {label(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => {
  const outline = outlineOf(colors);
  return {
    knob: {
      ...outline,
      backgroundColor: colors.accent,
      borderRadius: 9,
      height: 18,
      marginTop: 1,
      width: 18,
    },
    step: { alignItems: "center", flex: 1, gap: 4 },
    steps: { alignSelf: "stretch", maxWidth: 420, paddingTop: 2 },
    // The line runs between the first and last stops' centers (set inline): each stop takes an equal share of the row.
    stepsLine: { borderColor: colors.borderStrong, borderTopWidth: 1.5, position: "absolute", top: 11 },
    stepsRow: { flexDirection: "row" },
    stepText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
    stepTextSelected: { color: colors.accentText, fontWeight: "700" },
    tick: { backgroundColor: colors.borderStrong, height: 12, marginTop: 4, width: 1.5 },
  };
});
