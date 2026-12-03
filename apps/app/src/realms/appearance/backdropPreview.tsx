import { Text, View } from "react-native";
import { backdropImageOf } from "../../foundation/backdrop";
import { useStyles } from "../../foundation/styles";
import { makeThemedStyles, outlineOf, radii, useTheme } from "../../foundation/theme";

/** The live Custom backdrop as a swatch among its controls, for the layouts whose Workshop page covers it (CHG-0887). */
export function BackdropPreview() {
  const theme = useTheme();
  const styles = useStyles();
  const local = useLocalStyles();
  const backdrop = backdropImageOf(theme);
  if (backdrop === null) return null;
  // A variable, as React Native's style types do not name the web's background image.
  const paint = { backgroundColor: theme.colors.ground, backgroundImage: backdrop };
  return (
    <View style={local.preview}>
      <Text style={styles.body}>Backdrop preview</Text>
      <View accessibilityLabel="Backdrop preview" accessibilityRole="image" style={[local.swatch, paint]} />
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  preview: { gap: 8 },
  swatch: { ...outlineOf(colors), borderRadius: radii.md, height: 96 },
}));
