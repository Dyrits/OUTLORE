import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { StyleSheet, Text, View } from "react-native";
import { useStyles } from "../../foundation/styles";
import { Choice } from "../../ui/pickers";
import { SettingsRule } from "../../ui/settingsRule";
import { ThemeGalleryRows } from "./themeGalleryRows";

/** The Looks a Realm may take, in the order their control lists them. */
export const lookOptions: ReadonlyArray<RealmLook> = ["System", "Light", "Dark"];

/** What each Look is called on its control. */
export const lookLabels = { Dark: "Dark", Light: "Light", System: "System" } as const satisfies Record<
  RealmLook,
  string
>;

/** Props for the theme and Look rows that edit one Realm's appearance, in the Create Realm dialog or a Realm's own card. */
export type RealmAppearanceRowsProps = {
  readonly look: RealmLook;
  readonly onChangeLook: (look: RealmLook) => void;
  readonly onChangeTheme: (theme: RealmTheme) => void;
  readonly theme: RealmTheme;
};

/** The theme and Look rows of one Realm: the gallery of ready-made themes, and the light, dark, or system Look. */
export function RealmAppearanceRows({ look, onChangeLook, onChangeTheme, theme }: RealmAppearanceRowsProps) {
  const styles = useStyles();
  return (
    <>
      <ThemeGalleryRows look={look} onChange={onChangeTheme} theme={theme} />
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Appearance · light, dark, or the system's</Text>
        <Choice
          accessibilityLabel="Appearance"
          label={(choice) => lookLabels[choice]}
          onChange={onChangeLook}
          options={lookOptions}
          value={look}
        />
      </View>
    </>
  );
}

const local = StyleSheet.create({
  label: { flex: 1 },
  row: { alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "space-between" },
});
