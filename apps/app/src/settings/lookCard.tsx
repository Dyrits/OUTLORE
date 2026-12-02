import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { type CrestPillStyle, chooseCrestPillStyle, crestPillStyles, useCrestPillStyle } from "../crest";
import { chooseIslands, useIslands } from "../foundation/islands";
import { type Layout, layouts } from "../foundation/islandsRules";
import { chooseSidebarMode, chooseSidebarSide, useSidebarPreference } from "../foundation/sidebarPreference";
import { type SidebarMode, type SidebarSide, sidebarModes, sidebarSides } from "../foundation/sidebarPreferenceRules";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { classicNameOf, type Theme, themeLabels, themeSlugOf, themes } from "../foundation/themeRules";
import { realmKeyOf, useRealms } from "../realms";
import { Choice } from "../ui/pickers";
import { CustomThemeRows } from "./customThemeRows";
import { IslandRows } from "./islandRows";
import { SettingsCard, SettingsRule } from "./settingsParts";
import { hasThemeHistory, popThemeHistory, pushThemeHistory, type ThemeHistoryByRealm } from "./themeHistory";

type ThemeMode = "Classic" | "Custom";
const themeModes: ReadonlyArray<ThemeMode> = ["Classic", "Custom"];
const lookOptions: ReadonlyArray<RealmLook> = ["System", "Light", "Dark"];

const layoutLabels = { flat: "Flat", islands: "Islands" } as const satisfies Record<Layout, string>;
const lookLabels = { Dark: "Dark", Light: "Light", System: "System" } as const satisfies Record<RealmLook, string>;
const modeLabels = { Classic: "Classic", Custom: "Custom" } as const satisfies Record<ThemeMode, string>;

const crestPillLabels = { Dots: "Dots", Icons: "Icons" } as const satisfies Record<CrestPillStyle, string>;
const sidebarModeLabels = { docked: "Docked", overlay: "Overlay" } as const satisfies Record<SidebarMode, string>;
const sidebarSideLabels = { left: "Left", right: "Right" } as const satisfies Record<SidebarSide, string>;

/** The Workshop's reactive theme, look, layout, and sidebar preferences, applied live with no reload (ADR 0031). */
export function LookCard() {
  const styles = useStyles();
  const { look, realmTheme, setLook, setRealmTheme } = useTheme();
  const { activeRealm, appearanceFailure } = useRealms();
  const realmKey = realmKeyOf(activeRealm);
  const [histories, setHistories] = useState<ThemeHistoryByRealm>({});
  const { mode, side } = useSidebarPreference();
  const crestPillStyle = useCrestPillStyle();
  const { layout } = useIslands();

  const applyTheme = (next: RealmTheme) => {
    setHistories((previous) => pushThemeHistory(previous, realmKey, realmTheme));
    setRealmTheme(next);
  };

  const undoTheme = () => {
    const popped = popThemeHistory(histories, realmKey);
    if (popped.theme === null) return;
    setHistories(popped.histories);
    setRealmTheme(popped.theme);
  };

  const switchMode = (nextMode: ThemeMode) => {
    if (nextMode === realmTheme._tag) return;
    if (nextMode === "Classic") {
      applyTheme({ _tag: "Classic", name: realmTheme._tag === "Custom" ? realmTheme.base : realmTheme.name });
      return;
    }
    applyTheme({
      _tag: "Custom",
      base: realmTheme._tag === "Classic" ? realmTheme.name : realmTheme.base,
      contrast: 0.5,
      gradient: null,
      hue: 215,
      intensity: 0.5,
      texture: 0,
    });
  };

  return (
    <SettingsCard icon="sliders" title="Look">
      {appearanceFailure !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {appearanceFailure}
        </Text>
      )}
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Theme style · Classic presets or Custom OKLCH</Text>
        <Choice
          accessibilityLabel="Theme style"
          label={(choice) => modeLabels[choice]}
          onChange={switchMode}
          options={themeModes}
          value={realmTheme._tag}
        />
      </View>
      {realmTheme._tag === "Classic" ? (
        <>
          <SettingsRule />
          <View style={local.row}>
            <Text style={[styles.body, local.label]}>Theme</Text>
            <Choice
              accessibilityLabel="Theme"
              label={(name: Theme) => themeLabels[name]}
              onChange={(slug: Theme) => applyTheme({ _tag: "Classic", name: classicNameOf(slug) })}
              options={themes}
              value={themeSlugOf(realmTheme.name)}
            />
          </View>
        </>
      ) : (
        <CustomThemeRows
          canUndo={hasThemeHistory(histories, realmKey)}
          onChange={applyTheme}
          onUndo={undoTheme}
          value={realmTheme}
        />
      )}
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Layout · floating islands on a canvas, or one flat frame</Text>
        <Choice
          accessibilityLabel="Layout"
          label={(name) => layoutLabels[name]}
          onChange={(next) => chooseIslands({ layout: next })}
          options={layouts}
          value={layout}
        />
      </View>
      {layout === "islands" && <IslandRows />}
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Appearance · light, dark, or the system's</Text>
        <Choice
          accessibilityLabel="Appearance"
          label={(choice) => lookLabels[choice]}
          onChange={setLook}
          options={lookOptions}
          value={look}
        />
      </View>
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Realm switcher · Crests or quiet dots</Text>
        <Choice
          accessibilityLabel="Realm switcher"
          label={(choice) => crestPillLabels[choice]}
          onChange={chooseCrestPillStyle}
          options={crestPillStyles}
          value={crestPillStyle}
        />
      </View>
      <SettingsRule />
      <View style={local.row}>
        <Text style={[styles.body, local.label]}>Sidebar · floats over the panes, or stays beside them</Text>
        <Choice
          accessibilityLabel="Sidebar mode"
          label={(name) => sidebarModeLabels[name]}
          onChange={chooseSidebarMode}
          options={sidebarModes}
          value={mode}
        />
      </View>
      {mode === "overlay" && (
        <>
          <SettingsRule />
          <View style={local.row}>
            <Text style={[styles.body, local.label]}>Sidebar edge · where the pointer calls it</Text>
            <Choice
              accessibilityLabel="Sidebar edge"
              label={(name) => sidebarSideLabels[name]}
              onChange={chooseSidebarSide}
              options={sidebarSides}
              value={side}
            />
          </View>
        </>
      )}
    </SettingsCard>
  );
}

const local = StyleSheet.create({
  label: { flex: 1 },
  row: { alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "space-between" },
});
