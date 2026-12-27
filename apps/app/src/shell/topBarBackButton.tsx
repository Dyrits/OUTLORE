import { Pressable } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../foundation/theme";
import { useTopBarStyles } from "./topBarStyles";

/** The narrow window's Back button, which stands where the menu button does while a quest shows. */
export function TopBarBackButton({ label = "Back", onPress }: { label?: string; onPress: () => void }) {
  const { colors } = useTheme();
  const local = useTopBarStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.backIcon, pressed && local.topIconActive]}
    >
      <Svg
        fill="none"
        height={22}
        stroke={colors.onGround}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        viewBox="0 0 24 24"
        width={22}
      >
        <Path d="M15 6l-6 6 6 6" />
      </Svg>
    </Pressable>
  );
}
