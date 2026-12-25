import { Pressable, type StyleProp, Text, type ViewStyle } from "react-native";
import { Path, Rect } from "react-native-svg";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { tooltipOf } from "./pointer";
import { HeaderIcon } from "./questHeaderButtons";

/**
 * Marks the quest done, or takes the mark back: a checkbox, empty while the quest is open and ticked once it is done,
 * where it reads "Mark as not done". With words, it is a bordered button reading Done, tinted once the quest is done.
 */
export function DoneButton({
  hasWords = false,
  isDisabled = false,
  isDone,
  label = isDone ? "Mark as not done" : "Mark as done",
  onPress,
  style,
}: {
  hasWords?: boolean;
  isDisabled?: boolean;
  isDone: boolean;
  label?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const color = isDone ? colors.accentText : colors.textSecondary;
  if (hasWords)
    return (
      <Pressable
        {...tooltipOf(label)}
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ checked: isDone, disabled: isDisabled }}
        disabled={isDisabled}
        onPress={onPress}
        style={({ pressed }) => [
          local.done,
          isDone && local.doneChecked,
          pressed && local.pressed,
          isDisabled && local.disabled,
          style,
        ]}
      >
        <HeaderIcon color={color}>
          <Path d="M5 12.5l4.5 4.5L19 7.5" />
        </HeaderIcon>
        <Text style={[local.doneText, { color: isDone ? colors.accentText : colors.text }]}>Done</Text>
      </Pressable>
    );
  return (
    <Pressable
      {...tooltipOf(label)}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ checked: isDone, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={style}
    >
      <HeaderIcon color={color}>
        <Rect height={16} rx={3} width={16} x={4} y={4} />
        {isDone && <Path d="M8.5 12.5l2.5 2.5 4.5-5.5" />}
      </HeaderIcon>
    </Pressable>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  disabled: { opacity: 0.5 },
  done: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: 4,
    height: 30,
    paddingHorizontal: 10,
  },
  doneChecked: { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
  doneText: { fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  pressed: { backgroundColor: colors.controlActive },
}));
