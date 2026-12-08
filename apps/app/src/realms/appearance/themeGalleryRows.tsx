import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useStyles } from "../../foundation/styles";
import { fontSizes, makeThemedStyles, outlineOf, roundOf, useTheme } from "../../foundation/theme";
import { handCursor } from "../../ui/pointer";
import { themePreviewsOf } from "./themePreviews";

/** The gallery of ready-made themes: one preview each, in the Look being edited, chosen by pressing it. */
export function ThemeGalleryRows({
  look,
  onChange,
  theme,
}: {
  look: RealmLook;
  onChange: (theme: RealmTheme) => void;
  theme: RealmTheme;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { previewTheme } = useTheme();
  return (
    <View style={fixed.rows}>
      <Text style={styles.body}>Theme</Text>
      <View style={fixed.gallery}>
        {themePreviewsOf(theme, look, previewTheme).map(({ colors, isChosen, label, theme: choice }) => (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="button"
            accessibilityState={{ selected: isChosen }}
            aria-pressed={isChosen}
            key={label}
            onPress={() => onChange(choice)}
            style={[local.choice, isChosen && local.chosen]}
          >
            <View style={[local.preview, { backgroundColor: colors.page }]}>
              <View style={[local.card, { backgroundColor: colors.surface }]}>
                <Text style={[local.sample, { color: colors.text }]}>Aa</Text>
                <View style={[local.accent, { backgroundColor: colors.accent }]} />
              </View>
            </View>
            <Text numberOfLines={1} style={[local.name, isChosen && local.chosenName]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => ({
  accent: { borderRadius: radii.pill, height: 10, width: 28 },
  card: {
    alignItems: "center",
    borderRadius: radii.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 8,
  },
  // The frame is the same width when not chosen, so choosing a theme moves nothing.
  choice: { borderColor: "transparent", borderRadius: radii.lg, borderWidth: 2, gap: 4, padding: 3, ...handCursor },
  // The accent is faint against the surfaces of some dark themes; the highlight is held to 3:1 in every one.
  chosen: { borderColor: colors.highlight },
  chosenName: { color: colors.text, fontWeight: "600" },
  name: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm, textAlign: "center" },
  // The edge keeps a preview apart from the card it lies on when their backgrounds are close.
  preview: { ...outlineOf(colors, outlineWidth), ...roundOf(radii), padding: 8, width: 96 },
  sample: { fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "600" },
}));

const fixed = StyleSheet.create({
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  rows: { gap: 8 },
});
