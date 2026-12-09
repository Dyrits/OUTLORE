import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, outlineOf } from "../foundation/theme";
import { radioGroupKeysOf, radioTabStopOf } from "./radioKeys";

/** One step on an ordered scale, such as effort: a line with a stop per option and the chosen one filled. */
export function Steps<T extends string>({
  accessibilityLabel,
  options,
  value,
  label,
  valueLabel,
  onChange,
}: {
  accessibilityLabel: string;
  options: ReadonlyArray<T>;
  value: T;
  /** The text under a stop, which may be left empty to keep the scale uncrowded. */
  label: (option: T) => string;
  /** A stop's full name for assistive technology; falls back to the text under it, or the option itself when empty. */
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
          const text = label(option);
          const spoken = valueLabel !== undefined ? valueLabel(option) : text === "" ? option : text;
          return (
            <Pressable
              accessibilityLabel={spoken}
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
                {text}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth }) => {
  const outline = outlineOf(colors, outlineWidth);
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
