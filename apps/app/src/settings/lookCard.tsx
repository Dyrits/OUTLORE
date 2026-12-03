import { StyleSheet, Text, View } from "react-native";
import { type CrestPillStyle, chooseCrestPillStyle, crestPillStyles, useCrestPillStyle } from "../crest";
import { chooseIslands, useIslands } from "../foundation/islands";
import { type Layout, layouts } from "../foundation/islandsRules";
import { chooseSidebarMode, chooseSidebarSide, useSidebarPreference } from "../foundation/sidebarPreference";
import { type SidebarMode, type SidebarSide, sidebarModes, sidebarSides } from "../foundation/sidebarPreferenceRules";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { realmKeyOf, useRealms } from "../realms";
import { RealmAppearanceRows, useThemeUndo } from "../realms/appearance";
import { Choice } from "../ui/pickers";
import { SettingsRule } from "../ui/settingsRule";
import { IslandRows } from "./islandRows";
import { SettingsCard } from "./settingsParts";

const layoutLabels = { flat: "Flat", islands: "Islands" } as const satisfies Record<Layout, string>;

const crestPillLabels = { Dots: "Dots", Icons: "Icons" } as const satisfies Record<CrestPillStyle, string>;
const sidebarModeLabels = { docked: "Docked", overlay: "Overlay" } as const satisfies Record<SidebarMode, string>;
const sidebarSideLabels = { left: "Left", right: "Right" } as const satisfies Record<SidebarSide, string>;

/** The Workshop's reactive theme, look, layout, and sidebar preferences, applied live with no reload (ADR 0031). */
export function LookCard() {
  const styles = useStyles();
  const { look, realmTheme, setLook, setRealmTheme } = useTheme();
  const { activeRealm, appearanceFailure } = useRealms();
  const { canUndo, changeTheme, undo } = useThemeUndo(realmKeyOf(activeRealm), realmTheme, setRealmTheme);
  const { mode, side } = useSidebarPreference();
  const crestPillStyle = useCrestPillStyle();
  const { layout } = useIslands();

  return (
    <SettingsCard icon="sliders" title="Look">
      {appearanceFailure !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {appearanceFailure}
        </Text>
      )}
      <RealmAppearanceRows
        canUndo={canUndo}
        look={look}
        onChangeLook={setLook}
        onChangeTheme={changeTheme}
        onUndo={undo}
        theme={realmTheme}
      />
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
