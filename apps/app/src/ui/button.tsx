import type { ReactNode } from "react";
import { Pressable, Text } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { handCursor } from "./pointer";

/** A button: the accent fill for the main action, an outline for the others. */
export function Button({
  isDisabled = false,
  isLarge = false,
  isPrimary = true,
  isQuiet = false,
  label,
  mark,
  onPress,
}: {
  /** A small icon before the label. */
  mark?: ReactNode;
  isDisabled?: boolean;
  /** A tall button for a screen that is mostly this action. */
  isLarge?: boolean;
  isPrimary?: boolean;
  /** A plain button without its outline, as the way out beside a main action. */
  isQuiet?: boolean;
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
        isQuiet && local.quiet,
        isLarge && local.large,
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
    // A long name in the label, such as a preset's, wraps inside the button and never pushes it out of its place.
    maxWidth: "100%",
    minHeight: 32,
    paddingHorizontal: 14,
    paddingVertical: 6,
    ...handCursor,
  },
  buttonText: {
    color: colors.text,
    flexShrink: 1,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "600",
    minWidth: 0,
  },
  disabled: { opacity: 0.5 },
  large: { minHeight: 48 },
  plain: { backgroundColor: "transparent", borderColor: colors.edge },
  pressed: { opacity: 0.8 },
  primary: { backgroundColor: colors.accent, borderColor: colors.edge },
  primaryText: { color: colors.onAccent },
  quiet: { backgroundColor: "transparent", borderColor: "transparent" },
}));
