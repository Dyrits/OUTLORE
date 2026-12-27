import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { type CrestPillStyle, chooseCrestPillStyle, crestPillStyles, useCrestPillStyle } from "../crest";
import { chooseDensity, chooseTextSize, useDisplayPreference } from "../foundation/displayPreference";
import { type Density, densities, type TextSize, textSizes } from "../foundation/displayPreferenceRules";
import { chooseIslands, useIslands } from "../foundation/islands";
import { type Layout, layouts } from "../foundation/islandsRules";
import { useHasSidebar } from "../foundation/shellContext";
import { chooseSidebarMode, chooseSidebarSide, useSidebarPreference } from "../foundation/sidebarPreference";
import { type SidebarMode, type SidebarSide, sidebarModes, sidebarSides } from "../foundation/sidebarPreferenceRules";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { useRealms } from "../realms";
import { lookLabels, lookOptions, ThemeGalleryRows } from "../realms/appearance";
import { CardRows } from "../ui/cardRows";
import { Toggle } from "../ui/controls";
import { FoldChevron } from "../ui/foldChevron";
import { Choice } from "../ui/pickers";
import { IslandRows } from "./islandRows";
import { SettingsRow } from "./settingsRows";

const textSizeLabels = { default: "Default", large: "Large", small: "Small" } as const satisfies Record<
  TextSize,
  string
>;
const densityLabels = { comfortable: "Comfortable", compact: "Compact" } as const satisfies Record<Density, string>;
const layoutLabels = { flat: "Flat", islands: "Islands" } as const satisfies Record<Layout, string>;
const crestPillLabels = { Dots: "Dots", Icons: "Icons" } as const satisfies Record<CrestPillStyle, string>;
const sidebarModeLabels = { docked: "Docked", overlay: "Overlay" } as const satisfies Record<SidebarMode, string>;
const sidebarSideLabels = { left: "Left", right: "Right" } as const satisfies Record<SidebarSide, string>;

/**
 * The Workshop's Look and feel: this Realm's theme and light or dark, and the device's own preferences, applied live
 * with no reload (ADR 0031). A window without a sidebar leaves out the settings that only shape the wide one.
 */
export function LookSection({
  onStreamRepliesChange,
  shouldStreamReplies,
}: {
  onStreamRepliesChange: (shouldStreamReplies: boolean) => void;
  shouldStreamReplies: boolean;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const hasSidebar = useHasSidebar();
  const { look, realmTheme, setLook, setRealmTheme } = useTheme();
  const { appearanceFailure } = useRealms();
  const lookChoice = (
    <Choice
      accessibilityLabel="Light or dark"
      isStretched={!hasSidebar}
      label={(choice) => lookLabels[choice]}
      onChange={setLook}
      options={lookOptions}
      value={look}
    />
  );
  const { density, textSize } = useDisplayPreference();
  const textSizeChoice = (
    <Choice
      accessibilityLabel="Text size"
      isStretched={!hasSidebar}
      label={(choice) => textSizeLabels[choice]}
      onChange={chooseTextSize}
      options={textSizes}
      value={textSize}
    />
  );
  const replies = (
    <SettingsRow summary="Each reply shows while the agent writes it" title="Replies as they're written">
      <Toggle
        label="Show replies as they're written"
        onValueChange={onStreamRepliesChange}
        value={shouldStreamReplies}
      />
    </SettingsRow>
  );

  return (
    <>
      {appearanceFailure !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {appearanceFailure}
        </Text>
      )}
      <ThemeGalleryRows look={look} onChange={setRealmTheme} theme={realmTheme} />
      {hasSidebar ? (
        <>
          <CardRows>
            <SettingsRow summary="This Realm's own" title="Light or dark">
              {lookChoice}
            </SettingsRow>
            <SettingsRow summary="Across the app, on this device" title="Text size">
              {textSizeChoice}
            </SettingsRow>
            <SettingsRow summary="Space between rows in lists" title="Density">
              <Choice
                accessibilityLabel="Density"
                label={(choice) => densityLabels[choice]}
                onChange={chooseDensity}
                options={densities}
                value={density}
              />
            </SettingsRow>
            <SidebarRows />
            {replies}
          </CardRows>
          {Platform.OS === "web" && <WindowFrame />}
        </>
      ) : (
        <>
          <View style={fixed.field}>
            <Text style={local.fieldLabel}>Light or dark</Text>
            {lookChoice}
          </View>
          <View style={fixed.field}>
            <Text style={local.fieldLabel}>Text size</Text>
            {textSizeChoice}
          </View>
          <CardRows>{replies}</CardRows>
        </>
      )}
    </>
  );
}

/** The rows that shape a wide window's sidebar. */
function SidebarRows() {
  const { mode, side } = useSidebarPreference();
  const crestPillStyle = useCrestPillStyle();
  return (
    <>
      <SettingsRow summary="Stays beside the panes, or floats over them" title="Sidebar">
        <Choice
          accessibilityLabel="Sidebar mode"
          label={(name) => sidebarModeLabels[name]}
          onChange={chooseSidebarMode}
          options={sidebarModes}
          value={mode}
        />
      </SettingsRow>
      {mode === "overlay" && (
        <SettingsRow summary="Where the pointer calls it" title="Sidebar edge">
          <Choice
            accessibilityLabel="Sidebar edge"
            label={(name) => sidebarSideLabels[name]}
            onChange={chooseSidebarSide}
            options={sidebarSides}
            value={side}
          />
        </SettingsRow>
      )}
      <SettingsRow summary="How other Realms are shown" title="Realm switcher">
        <Choice
          accessibilityLabel="Realm switcher"
          label={(choice) => crestPillLabels[choice]}
          onChange={chooseCrestPillStyle}
          options={crestPillStyles}
          value={crestPillStyle}
        />
      </SettingsRow>
    </>
  );
}

/** The window's frame and, behind **Adjust**, its layout and the Islands layout's own settings. */
function WindowFrame() {
  const local = useLocalStyles();
  const { colors } = useTheme();
  const { layout } = useIslands();
  const [isOpen, setOpen] = useState(false);
  return (
    <CardRows>
      <SettingsRow summary="Flat, or floating islands: canvas, gap, corners and lift" title="Window frame">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          aria-expanded={isOpen}
          onPress={() => setOpen(!isOpen)}
          style={fixed.adjust}
        >
          <FoldChevron color={colors.textSecondary} isOpen={isOpen} size={14} />
          <Text style={local.adjustText}>Adjust</Text>
        </Pressable>
      </SettingsRow>
      {isOpen && (
        <SettingsRow summary="Floating islands on a canvas, or one flat frame" title="Layout">
          <Choice
            accessibilityLabel="Layout"
            label={(name) => layoutLabels[name]}
            onChange={(next) => chooseIslands({ layout: next })}
            options={layouts}
            value={layout}
          />
        </SettingsRow>
      )}
      {isOpen && layout === "islands" && <IslandRows />}
    </CardRows>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  adjustText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  fieldLabel: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
}));

const fixed = StyleSheet.create({
  adjust: { alignItems: "center", flexDirection: "row", gap: 6, paddingHorizontal: 8, paddingVertical: 6 },
  field: { gap: 8 },
});
