import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { StyleSheet, Text, View } from "react-native";
import { useStyles } from "../../foundation/styles";
import {
  classicNameOf,
  paletteNameOf,
  type Theme,
  themeLabels,
  themeSlugOf,
  themes,
} from "../../foundation/themeRules";
import { Choice } from "../../ui/pickers";
import { SettingsRule } from "../../ui/settingsRule";

const lookOptions: ReadonlyArray<RealmLook> = ["System", "Light", "Dark"];

const lookLabels = { Dark: "Dark", Light: "Light", System: "System" } as const satisfies Record<RealmLook, string>;

/** Props for the theme and Look rows that edit one Realm's appearance, on the Look card or a Realm's own card. */
export type RealmAppearanceRowsProps = {
  readonly look: RealmLook;
  readonly onChangeLook: (look: RealmLook) => void;
  readonly onChangeTheme: (theme: RealmTheme) => void;
  readonly theme: RealmTheme;
};

/** The theme and Look rows of one Realm: a ready-made theme, and the light, dark, or system Look. */
export function RealmAppearanceRows({ look, onChangeLook, onChangeTheme, theme }: RealmAppearanceRowsProps) {
  const styles = useStyles();
  return (
    <>
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Theme</Text>
        <Choice
          accessibilityLabel="Theme"
          label={(name: Theme) => themeLabels[name]}
          onChange={(slug: Theme) => onChangeTheme({ _tag: "Classic", name: classicNameOf(slug) })}
          options={themes}
          value={themeSlugOf(paletteNameOf(theme))}
        />
      </View>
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
