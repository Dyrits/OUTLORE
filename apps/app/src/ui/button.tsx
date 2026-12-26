import type { ReactNode } from "react";
import { Pressable, Text } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { handCursor } from "./pointer";

/** A button: the accent fill for the main action, an outline for the others. */
export function Button({
  isDisabled = false,
  isPrimary = true,
  label,
  mark,
  onPress,
}: {
  /** A small icon before the label. */
  mark?: ReactNode;
  isDisabled?: boolean;
  isPrimary?: boolean;
  label: string;
  onPress: () => void;
}) {
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        local.button,
        isPrimary ? local.primary : local.plain,
        pressed && local.pressed,
        isDisabled && local.disabled,
      ]}
    >
      {mark}
      <Text style={[local.buttonText, isPrimary && local.primaryText]}>{label}</Text>
    </Pressable>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  button: {
    alignItems: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 32,
    paddingHorizontal: 14,
    paddingVertical: 6,
    ...handCursor,
  },
  buttonText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  disabled: { opacity: 0.5 },
  plain: { backgroundColor: "transparent", borderColor: colors.edge },
  pressed: { opacity: 0.8 },
  primary: { backgroundColor: colors.accent, borderColor: colors.edge },
  primaryText: { color: colors.onAccent },
}));
