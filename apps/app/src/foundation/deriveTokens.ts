import type { MissionState, RealmLook, RealmTheme, ThreadState } from "@outlore/contracts";
import { type ColorScheme, schemeOf } from "./colorSchemeRules";
import { type Palette, palettes } from "./palettes";
import { keepReadable } from "./readableTokens";
import { paletteNameOf, themeSlugOf } from "./themeRules";
import { sharedThemeStyle, type ThemeStyle } from "./themeStyle";

// Pure token derivation for the ready-made Realm themes, held to WCAG 2.1 contrast (CHG-0868, ADR 0031).

/** The system's accessibility preferences that tighten the contrast floors. */
export type AccessibilityFloors = {
  readonly increasedContrast: boolean;
};

/** Default accessibility floors when the OS reports no elevated contrast setting. */
export const defaultAccessibilityFloors: AccessibilityFloors = {
  increasedContrast: false,
};

/** How each quest or thread state reads: its ink color and the soft fill behind its mark. */
export type StateTones = Record<ThreadState | MissionState, { readonly color: string; readonly soft: string }>;

/** The resolved tokens derived from a Realm's theme and Look. */
export type DerivedTheme = {
  readonly colors: Palette;
  readonly scheme: ColorScheme;
  readonly stateTones: StateTones;
  readonly style: ThemeStyle;
};

/** Builds the untinted state tone map from a palette. */
export const stateTonesOf = (palette: Palette): StateTones => ({
  Archived: { color: palette.textMuted, soft: palette.controlActive },
  Attention: { color: palette.warningText, soft: palette.marker },
  Failed: { color: palette.dangerText, soft: palette.dangerSoft },
  Fresh: { color: palette.textMuted, soft: palette.controlActive },
  Fulfilled: { color: palette.successText, soft: palette.successSoft },
  Resting: { color: palette.yellow, soft: palette.yellowSoft },
  Stopped: { color: palette.textSecondary, soft: palette.controlActive },
  Underway: { color: palette.underwayText, soft: palette.underwaySoft },
  Waiting: { color: palette.violet, soft: palette.violetSoft },
});

/** Derives a complete, WCAG-verified palette from a Realm theme and Look; a Custom theme derives as its base. */
export function deriveTokens(
  realmTheme: RealmTheme,
  look: RealmLook,
  systemScheme: ColorScheme,
  accessibility: AccessibilityFloors = defaultAccessibilityFloors,
): DerivedTheme {
  const scheme = schemeOf(look, systemScheme);
  const textFloor = accessibility.increasedContrast ? 7.0 : 4.5;
  const controlFloor = accessibility.increasedContrast ? 4.5 : 3.0;
  const palette = palettes[themeSlugOf(paletteNameOf(realmTheme))][scheme];
  const { colors } = keepReadable(palette, textFloor, controlFloor);
  return { colors, scheme, stateTones: stateTonesOf(colors), style: sharedThemeStyle };
}
