import { Platform, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

/** A click handler for a web element that takes no focus; React Native's types name none on a view. */
const clickOf = (onClick: (() => void) | undefined): object => ({ onClick });

/**
 * The layer behind a floating list or dialog: a press on it closes. On the web the keyboard has Escape, so the layer
 * takes no focus and the list or dialog is what the focus starts in; a phone keeps it named for its screen reader.
 */
export function Backdrop({
  label,
  onPress,
  style,
}: {
  label: string;
  onPress: (() => void) | undefined;
  style?: StyleProp<ViewStyle>;
}) {
  const fill = [StyleSheet.absoluteFill, style];
  if (Platform.OS !== "web")
    return <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={fill} />;
  return <View aria-hidden {...clickOf(onPress)} style={fill} testID="backdrop" />;
}
