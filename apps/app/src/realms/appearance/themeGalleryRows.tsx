import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { useState } from "react";
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import { useStyles } from "../../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../../foundation/theme";
import { handCursor } from "../../ui/pointer";
import { themeColumnsOf } from "./themeColumns";
import { themePreviewsOf } from "./themePreviews";

/** The gallery of ready-made themes: one tile each, in the Look being edited, chosen by pressing it. */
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
  const [width, setWidth] = useState<number | null>(null);
  const column = { width: `${100 / themeColumnsOf(width)}%` } as const;
  return (
    <View style={fixed.rows}>
      <Text style={styles.body}>Theme</Text>
      <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)} style={fixed.gallery}>
        {themePreviewsOf(theme, look, previewTheme).map(({ colors, isChosen, label, theme: choice }) => (
          <View key={label} style={[fixed.cell, column]}>
            <Pressable
              accessibilityLabel={label}
              accessibilityRole="button"
              accessibilityState={{ selected: isChosen }}
              aria-pressed={isChosen}
              onPress={() => onChange(choice)}
              style={[local.choice, isChosen && local.chosen]}
            >
              <View style={[local.preview, { backgroundColor: colors.page }]}>
                <View style={[local.textBar, { backgroundColor: colors.text }]} />
                <View style={[local.accentBar, { backgroundColor: colors.accent }]} />
              </View>
              <Text numberOfLines={1} style={[local.name, isChosen && local.chosenName]}>
                {label}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  accentBar: { borderRadius: radii.pill, height: 6, width: "22%" },
  choice: {
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 2,
    gap: 5,
    padding: 6,
    paddingBottom: 5,
    ...handCursor,
  },
  // The accent is faint against the surfaces of some dark themes; the highlight is held to 3:1 in every one.
  chosen: { borderColor: colors.highlight },
  chosenName: { color: colors.text, fontWeight: "600" },
  name: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm, textAlign: "center" },
  // The edge keeps a preview apart from the page it lies on when their backgrounds are close.
  preview: {
    alignItems: "flex-end",
    borderColor: colors.edge,
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: "row",
    height: 54,
    justifyContent: "space-between",
    padding: 6,
  },
  textBar: { borderRadius: radii.pill, height: 6, width: "38%" },
}));

const fixed = StyleSheet.create({
  cell: { padding: 4 },
  // The cells' padding spaces the tiles; the margin takes it off the gallery's own edges.
  gallery: { flexDirection: "row", flexWrap: "wrap", margin: -4 },
  rows: { gap: 8 },
});
