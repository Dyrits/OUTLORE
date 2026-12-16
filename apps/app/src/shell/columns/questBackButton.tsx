import { Pressable } from "react-native";
import Svg, { Path } from "react-native-svg";
import { makeThemedStyles, useTheme } from "../../foundation/theme";
import { backIdOf } from "./columnFocus";

const useBackStyles = makeThemedStyles((colors, { radii }) => ({
  control: { alignItems: "center", borderRadius: radii.sm, height: 28, justifyContent: "center", width: 28 },
  controlPressed: { backgroundColor: colors.controlHover },
}));

/** The back arrow at the head of an open quest's title, which returns to the list. */
export function QuestBackButton({ onPress }: { readonly onPress: () => void }) {
  const { colors } = useTheme();
  const themed = useBackStyles();
  return (
    <Pressable
      accessibilityLabel="Back to the quest list"
      accessibilityRole="button"
      hitSlop={6}
      nativeID={backIdOf("quest")}
      onPress={onPress}
      style={({ pressed }) => [themed.control, pressed && themed.controlPressed]}
    >
      <Svg
        fill="none"
        height={20}
        stroke={colors.textSecondary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        viewBox="0 0 24 24"
        width={20}
      >
        <Path d="M15 6l-6 6 6 6" />
      </Svg>
    </Pressable>
  );
}
