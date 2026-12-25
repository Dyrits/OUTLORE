import { Pressable, type StyleProp, Text, type ViewStyle } from "react-native";
import { useStyles } from "../foundation/styles";

/** One button of a question's card: an answer to give, filled where it is the one to give first. */
export function AnswerButton({
  isDisabled = false,
  isPrimary = false,
  label,
  onPress,
  style,
}: {
  isDisabled?: boolean;
  isPrimary?: boolean;
  label: string;
  onPress: () => void;
  /** Changes the button's size, as where two answers share a row. */
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={[styles.answer, isPrimary && styles.answerPrimary, style, isDisabled && { opacity: 0.4 }]}
    >
      <Text style={[styles.answerText, isPrimary && styles.answerTextPrimary]}>{label}</Text>
    </Pressable>
  );
}
