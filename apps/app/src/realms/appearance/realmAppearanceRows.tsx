import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { StyleSheet, Text, View } from "react-native";
import { useStyles } from "../../foundation/styles";
import { classicNameOf, type Theme, themeLabels, themeSlugOf, themes } from "../../foundation/themeRules";
import { Choice } from "../../ui/pickers";
import { SettingsRule } from "../../ui/settingsRule";
import { CustomThemeRows } from "./customThemeRows";
import { switchThemeMode, type ThemeMode, themeModes } from "./themeEditorRules";

const lookOptions: ReadonlyArray<RealmLook> = ["System", "Light", "Dark"];

const lookLabels = { Dark: "Dark", Light: "Light", System: "System" } as const satisfies Record<RealmLook, string>;
const modeLabels = { Classic: "Classic", Custom: "Custom" } as const satisfies Record<ThemeMode, string>;

/** Props for the theme and Look rows that edit one Realm's appearance, on the Look card or a Realm's own card. */
export type RealmAppearanceRowsProps = {
  /** Whether the Custom editor's Undo has a theme to go back to. */
  readonly canUndo: boolean;
  readonly look: RealmLook;
  readonly onChangeLook: (look: RealmLook) => void;
  readonly onChangeTheme: (theme: RealmTheme) => void;
  /** Steps the Custom theme back to the one before the last change, when `canUndo`. */
  readonly onUndo: () => void;
  readonly theme: RealmTheme;
};

/** The theme and Look rows of one Realm: the Classic or Custom theme, and the light, dark, or system Look. */
export function RealmAppearanceRows({
  canUndo,
  look,
  onChangeLook,
  onChangeTheme,
  onUndo,
  theme,
}: RealmAppearanceRowsProps) {
  const styles = useStyles();
  const switchMode = (nextMode: ThemeMode) => {
    const next = switchThemeMode(theme, nextMode);
    if (next !== null) onChangeTheme(next);
  };
  return (
    <>
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Theme style · Classic presets or Custom OKLCH</Text>
        <Choice
          accessibilityLabel="Theme style"
          label={(mode) => modeLabels[mode]}
          onChange={switchMode}
          options={themeModes}
          value={theme._tag}
        />
      </View>
      {theme._tag === "Classic" ? (
        <>
          <SettingsRule />
          <View style={local.row}>
            <Text style={[styles.body, local.label]}>Theme</Text>
            <Choice
              accessibilityLabel="Theme"
              label={(name: Theme) => themeLabels[name]}
              onChange={(slug: Theme) => onChangeTheme({ _tag: "Classic", name: classicNameOf(slug) })}
              options={themes}
              value={themeSlugOf(theme.name)}
            />
          </View>
        </>
      ) : (
        <CustomThemeRows canUndo={canUndo} onChange={onChangeTheme} onUndo={onUndo} value={theme} />
      )}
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
