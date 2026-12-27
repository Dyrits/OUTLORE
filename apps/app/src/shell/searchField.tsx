import { type StyleProp, TextInput, View, type ViewStyle } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { PhoneIcon } from "./phoneIcons";

/** A field that filters the list beneath it, with a magnifying glass; its placeholder is also its name. */
export function SearchField({
  isCompact = false,
  label,
  onChange,
  style,
  value,
}: {
  /** As low as a button, for a field beside one on the desktop. */
  isCompact?: boolean;
  label: string;
  onChange: (next: string) => void;
  style?: StyleProp<ViewStyle>;
  value: string;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  return (
    <View style={[local.field, isCompact && local.compactField, style]}>
      <PhoneIcon color={colors.textMuted} name="search" size={18} />
      <TextInput
        accessibilityLabel={label}
        onChangeText={onChange}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        style={[local.input, isCompact && local.compactInput]}
        value={value}
      />
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  compactField: { borderRadius: radii.md, minHeight: 34 },
  compactInput: { fontSize: fontSizes.md, minHeight: 32 },
  field: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  // A phone zooms a page whose field is set below 16.
  input: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.lg, minHeight: 42, minWidth: 0 },
}));
