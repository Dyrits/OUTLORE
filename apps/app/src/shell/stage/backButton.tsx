import { Pressable } from "react-native";
import { Path } from "react-native-svg";
import { makeThemedStyles, useTheme } from "../../foundation/theme";
import { HeaderIcon } from "../../ui/questHeaderButtons";

/** The back arrow at the head of what the panel drilled into, which returns to where it came from. */
export function BackButton({ label, onPress }: { readonly label: string; readonly onPress: () => void }) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [local.control, pressed && local.controlPressed]}
    >
      <HeaderIcon color={colors.textSecondary}>
        <Path d="M15 6l-6 6 6 6" />
      </HeaderIcon>
    </Pressable>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  control: { alignItems: "center", borderRadius: radii.sm, height: 28, justifyContent: "center", width: 28 },
  controlPressed: { backgroundColor: colors.controlHover },
}));
