import type {
  ClassicThemeName,
  CustomThemeGradient,
  MissionState,
  RealmLook,
  RealmTheme,
  ThreadState,
} from "@outlore/contracts";
import { type ColorScheme, schemeOf } from "./colorSchemeRules";
import { customPaletteOf } from "./customTokens";
import { avoidWarmMud, clampSurfaceForContrast, endpointOf } from "./oklch";
import { type Palette, palettes } from "./palettes";
import { keepReadable } from "./readableTokens";
import { defaultGradientAngle, themeSlugOf } from "./themeRules";

// Pure token derivation for Classic and Custom OKLCH Realm themes with guaranteed WCAG 2.1 contrast (CHG-0868, ADR 0031).

/** Accessibility preferences that tighten surface opacity and contrast floors. */
export type AccessibilityFloors = {
  readonly increasedContrast: boolean;
  readonly reduceTransparency: boolean;
};

/** Default accessibility floors when the OS reports no elevated contrast or transparency settings. */
export const defaultAccessibilityFloors: AccessibilityFloors = {
  increasedContrast: false,
  reduceTransparency: false,
};

/** How each quest or thread state reads: its ink color and the soft fill behind its mark. */
export type StateTones = Record<ThreadState | MissionState, { readonly color: string; readonly soft: string }>;

/** The resolved tokens and backdrop metadata derived from a Realm's theme and Look. */
export type DerivedTheme = {
  readonly colors: Palette;
  readonly gradientCss: string | null;
  readonly gradientStops: ReadonlyArray<string>;
  readonly scheme: ColorScheme;
  readonly stateTones: StateTones;
  readonly textureOpacity: number;
};

// A gradient blends its stops, and a blend of two readable stops can sit slightly closer to the text than either.
const backdropMargin = 1.08;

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

const formatGradientCss = (gradient: CustomThemeGradient, stops: ReadonlyArray<string>): string => {
  const parts = gradient.stops.map((stop, index) => `${stops[index] ?? stops[0]} ${Math.round(stop.position * 100)}%`);
  if (gradient.type === "Radial") return `radial-gradient(circle at 30% 20%, ${parts.join(", ")})`;
  const angle = Math.round(gradient.angle ?? defaultGradientAngle);
  if (gradient.type === "Angular") return `conic-gradient(from ${angle}deg, ${parts.join(", ")})`;
  return `linear-gradient(${angle}deg, ${parts.join(", ")})`;
};

const backdropGradientOf = (
  gradient: CustomThemeGradient | null,
  colors: Palette,
  intensity: number,
  textFloor: number,
  scheme: ColorScheme,
): { readonly css: string | null; readonly stops: ReadonlyArray<string> } => {
  if (gradient === null) return { css: null, stops: [] };
  // Each stop is held away from every ink drawn on the backdrop, the grain only moving it further (backdrop.ts).
  const backdropInks = [
    colors.text,
    colors.textSecondary,
    colors.textMuted,
    colors.textDim,
    colors.onGround,
    colors.accentText,
  ];
  const stops = gradient.stops.map((stop) => {
    const baseLightness = stop.lightness ?? (scheme === "dark" ? 0.19 : 0.94);
    const candidate = avoidWarmMud({
      chroma: Math.min(0.1, 0.02 + intensity * 0.08),
      hue: stop.hue,
      lightness: baseLightness,
    });
    // A margined floor no stop reaches keeps the direction's endpoint, the farthest color there is, and the readability test holds the drawn stops to the plain floor.
    return clampSurfaceForContrast(candidate, backdropInks, textFloor * backdropMargin, scheme) ?? endpointOf(scheme);
  });
  return { css: formatGradientCss(gradient, stops), stops };
};

/** Derives a complete, WCAG-verified palette and backdrop metadata from a Realm theme and Look. */
export function deriveTokens(
  realmTheme: RealmTheme,
  look: RealmLook,
  systemScheme: ColorScheme,
  accessibility: AccessibilityFloors = defaultAccessibilityFloors,
): DerivedTheme {
  const scheme = schemeOf(look, systemScheme);
  const textFloor = accessibility.increasedContrast ? 7.0 : 4.5;
  const controlFloor = accessibility.increasedContrast ? 4.5 : 3.0;

  if (realmTheme._tag === "Classic") {
    const { colors } = keepReadable(palettes[themeSlugOf(realmTheme.name)][scheme], textFloor, controlFloor);
    return {
      colors,
      gradientCss: null,
      gradientStops: [],
      scheme,
      stateTones: stateTonesOf(colors),
      textureOpacity: 0,
    };
  }

  const base = palettes[themeSlugOf(realmTheme.base)][scheme];
  const effectiveIntensity = accessibility.reduceTransparency
    ? Math.max(realmTheme.intensity, 0.25)
    : realmTheme.intensity;
  const effectiveContrast = accessibility.increasedContrast ? Math.max(realmTheme.contrast, 0.85) : realmTheme.contrast;

  const { colors } = keepReadable(
    customPaletteOf(
      base,
      { contrast: effectiveContrast, hue: realmTheme.hue, intensity: effectiveIntensity, scheme },
      { control: controlFloor, text: textFloor },
    ),
    textFloor,
    controlFloor,
  );
  const backdrop = backdropGradientOf(realmTheme.gradient, colors, effectiveIntensity, textFloor, scheme);
  const textureOpacity = accessibility.reduceTransparency ? 0 : Math.min(0.35, realmTheme.texture * 0.35);

  return {
    colors,
    gradientCss: backdrop.css,
    gradientStops: backdrop.stops,
    scheme,
    stateTones: stateTonesOf(colors),
    textureOpacity,
  };
}

/** Generates a constrained Custom Realm theme from a caller-provided seed, guaranteed to pass WCAG 2.1 contrast clamping. */
export function shuffleCustomTheme(base: ClassicThemeName, seed: number): Extract<RealmTheme, { _tag: "Custom" }> {
  const normalized = Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1;
  const hue = Math.round(normalized * 360) % 360;
  const intensity = Number((0.35 + ((normalized * 7) % 1) * 0.45).toFixed(2));
  const contrast = Number((0.45 + ((normalized * 13) % 1) * 0.35).toFixed(2));
  const secondHue = (hue + 45) % 360;
  return {
    _tag: "Custom",
    base,
    contrast,
    gradient: {
      angle: defaultGradientAngle,
      stops: [
        { hue, position: 0 },
        { hue: secondHue, position: 1 },
      ],
      type: "Linear",
    },
    hue,
    intensity,
    texture: 0,
  };
}
