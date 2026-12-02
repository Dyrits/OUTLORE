import type {
  ClassicThemeName,
  CustomThemeGradient,
  MissionState,
  RealmLook,
  RealmTheme,
  ThreadState,
} from "@outlore/contracts";
import { luminanceOf } from "./colorMix";
import type { ColorScheme } from "./colorSchemeRules";
import { avoidWarmMud, clampForegroundForContrast, clampSurfaceForContrast, hexToOklch, oklchToHex } from "./oklch";
import { type Palette, palettes } from "./palettes";
import { themeSlugOf } from "./themeRules";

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

/** Resolves a Realm's Look preference against the system's color scheme. */
export const resolvedSchemeOf = (look: RealmLook, systemScheme: ColorScheme): ColorScheme => {
  if (look === "Light") return "light";
  if (look === "Dark") return "dark";
  return systemScheme;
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

const tintSurface = (
  baseHex: string,
  hue: number,
  intensity: number,
  contrast: number,
  scheme: ColorScheme,
  chromaScale: number,
): ReturnType<typeof hexToOklch> => {
  const base = hexToOklch(baseHex);
  const targetChroma = Math.min(0.11, intensity * chromaScale);
  const contrastShift = (contrast - 0.5) * (scheme === "dark" ? -0.07 : 0.06);
  return avoidWarmMud({
    chroma: base.chroma * (1 - intensity * 0.7) + targetChroma,
    hue,
    lightness: Math.min(0.99, Math.max(0.05, base.lightness + contrastShift)),
  });
};

const formatGradientCss = (gradient: CustomThemeGradient, stops: ReadonlyArray<string>): string => {
  const parts = gradient.stops.map((stop, index) => `${stops[index] ?? stops[0]} ${Math.round(stop.position * 100)}%`);
  if (gradient.type === "Radial") return `radial-gradient(circle at 30% 20%, ${parts.join(", ")})`;
  if (gradient.type === "Angular")
    return `conic-gradient(from ${Math.round(gradient.angle ?? 0)}deg, ${parts.join(", ")})`;
  return `linear-gradient(${Math.round(gradient.angle ?? 135)}deg, ${parts.join(", ")})`;
};

/** Derives a complete, WCAG-verified palette and backdrop metadata from a Realm theme and Look. */
export function deriveTokens(
  realmTheme: RealmTheme,
  look: RealmLook,
  systemScheme: ColorScheme,
  accessibility: AccessibilityFloors = defaultAccessibilityFloors,
): DerivedTheme {
  const scheme = resolvedSchemeOf(look, systemScheme);
  const textFloor = accessibility.increasedContrast ? 7.0 : 4.5;
  const controlFloor = accessibility.increasedContrast ? 4.5 : 3.0;

  if (realmTheme._tag === "Classic") {
    const base = palettes[themeSlugOf(realmTheme.name)][scheme];
    const colors = accessibility.increasedContrast
      ? tightenClassicContrast(base, scheme, textFloor, controlFloor)
      : base;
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
  const { contrast, gradient, hue, intensity, texture } = realmTheme;
  const foregroundDirection: ColorScheme = scheme === "dark" ? "light" : "dark";
  const effectiveIntensity = accessibility.reduceTransparency ? Math.max(intensity, 0.25) : intensity;
  const effectiveContrast = accessibility.increasedContrast ? Math.max(contrast, 0.85) : contrast;

  const textGuards = [base.text, base.textSecondary];
  const groundGuards = [base.text, base.onGround];

  const surface = clampSurfaceForContrast(
    tintSurface(base.surface, hue, effectiveIntensity, effectiveContrast, scheme, 0.085),
    textGuards,
    textFloor,
    scheme,
  );
  const page = clampSurfaceForContrast(
    tintSurface(base.page, hue, effectiveIntensity, effectiveContrast, scheme, 0.08),
    textGuards,
    textFloor,
    scheme,
  );
  const canvas = clampSurfaceForContrast(
    tintSurface(base.canvas, hue, effectiveIntensity, effectiveContrast, scheme, 0.075),
    textGuards,
    textFloor,
    scheme,
  );
  const sidebar = clampSurfaceForContrast(
    tintSurface(base.sidebar, hue, effectiveIntensity, effectiveContrast, scheme, 0.095),
    groundGuards,
    textFloor,
    scheme,
  );
  const ground = clampSurfaceForContrast(
    tintSurface(base.ground, hue, effectiveIntensity, effectiveContrast, scheme, 0.09),
    groundGuards,
    textFloor,
    scheme,
  );
  const control = clampSurfaceForContrast(
    tintSurface(base.control, hue, effectiveIntensity, effectiveContrast, scheme, 0.08),
    textGuards,
    textFloor,
    scheme,
  );
  const controlHover = clampSurfaceForContrast(
    tintSurface(base.controlHover, hue, effectiveIntensity, effectiveContrast, scheme, 0.085),
    textGuards,
    textFloor,
    scheme,
  );
  const controlActive = clampSurfaceForContrast(
    tintSurface(base.controlActive, hue, effectiveIntensity, effectiveContrast, scheme, 0.09),
    textGuards,
    textFloor,
    scheme,
  );
  const bubble = clampSurfaceForContrast(
    tintSurface(base.bubble, hue, effectiveIntensity, effectiveContrast, scheme, 0.07),
    textGuards,
    textFloor,
    scheme,
  );
  const bubbleUser = clampSurfaceForContrast(
    tintSurface(base.bubbleUser, hue, effectiveIntensity, effectiveContrast, scheme, 0.11),
    textGuards,
    textFloor,
    scheme,
  );
  const terminal = clampSurfaceForContrast(
    tintSurface(base.terminal, hue, effectiveIntensity, effectiveContrast, scheme, 0.1),
    textGuards,
    textFloor,
    scheme,
  );

  const primarySurfaces = [page, surface, canvas, control, bubble, bubbleUser];
  const text = clampForegroundForContrast(
    hexToOklch(base.text),
    [...primarySurfaces, sidebar, ground],
    textFloor,
    foregroundDirection,
  );
  const textSecondary = clampForegroundForContrast(
    hexToOklch(base.textSecondary),
    [...primarySurfaces, sidebar],
    textFloor,
    foregroundDirection,
  );
  const onGround = clampForegroundForContrast(
    hexToOklch(base.onGround),
    [ground, sidebar],
    textFloor,
    foregroundDirection,
  );

  const accentBase = avoidWarmMud({
    chroma: Math.max(0.09, Math.min(0.18, 0.08 + effectiveIntensity * 0.1)),
    hue,
    lightness: scheme === "dark" ? 0.56 : 0.44,
  });
  const accentDirection: ColorScheme = luminanceOf(base.onAccent) > 0.5 ? "dark" : "light";
  const accent = clampSurfaceForContrast(accentBase, [base.onAccent], textFloor, accentDirection);
  const accentSoft = clampSurfaceForContrast(
    avoidWarmMud({
      chroma: Math.min(0.07, 0.02 + effectiveIntensity * 0.05),
      hue,
      lightness: scheme === "dark" ? 0.24 : 0.91,
    }),
    [text],
    textFloor,
    scheme,
  );
  const accentText = clampForegroundForContrast(
    avoidWarmMud({
      chroma: Math.min(0.16, 0.07 + effectiveIntensity * 0.09),
      hue,
      lightness: scheme === "dark" ? 0.78 : 0.36,
    }),
    [page, surface, accentSoft],
    textFloor,
    foregroundDirection,
  );

  const border = oklchToHex(tintSurface(base.border, hue, effectiveIntensity, effectiveContrast, scheme, 0.06));
  const borderStrong = clampForegroundForContrast(
    tintSurface(base.borderStrong, hue, effectiveIntensity, effectiveContrast, scheme, 0.07),
    [page, surface],
    controlFloor,
    foregroundDirection,
  );
  const edge = clampForegroundForContrast(
    tintSurface(base.edge, hue, effectiveIntensity, effectiveContrast, scheme, 0.07),
    [page, surface, control],
    controlFloor,
    foregroundDirection,
  );
  const highlight = clampForegroundForContrast(
    hexToOklch(base.highlight),
    [page, surface, sidebar],
    controlFloor,
    foregroundDirection,
  );

  const gradientStops =
    gradient === null
      ? []
      : gradient.stops.map((stop) => {
          const baseLightness = stop.lightness ?? (scheme === "dark" ? 0.19 : 0.94);
          const candidate = avoidWarmMud({
            chroma: Math.min(0.1, 0.02 + effectiveIntensity * 0.08),
            hue: stop.hue,
            lightness: baseLightness,
          });
          return clampSurfaceForContrast(candidate, [text, textSecondary, onGround], textFloor, scheme);
        });
  const gradientCss = gradient === null ? null : formatGradientCss(gradient, gradientStops);

  // State colors (danger, success, warning, underway, violet, yellow, marker) stay untinted from the base palette.
  const colors: Palette = {
    ...base,
    accent,
    accentSoft,
    accentText,
    border,
    borderStrong,
    bubble,
    bubbleUser,
    canvas,
    control,
    controlActive,
    controlHover,
    cornerButton: controlActive,
    edge,
    frame: surface,
    glowCool: accent,
    ground,
    highlight,
    onGround,
    page,
    sidebar,
    surface,
    terminal,
    text,
    textSecondary,
  };

  const textureOpacity = accessibility.reduceTransparency ? 0 : Math.min(0.35, texture * 0.35);
  return {
    colors,
    gradientCss,
    gradientStops,
    scheme,
    stateTones: stateTonesOf(colors),
    textureOpacity,
  };
}

const tightenClassicContrast = (
  base: Palette,
  scheme: ColorScheme,
  textFloor: number,
  controlFloor: number,
): Palette => {
  const foregroundDirection: ColorScheme = scheme === "dark" ? "light" : "dark";
  const surfaces = [base.page, base.surface, base.canvas, base.sidebar, base.control];
  return {
    ...base,
    borderStrong: clampForegroundForContrast(
      hexToOklch(base.borderStrong),
      [base.page, base.surface],
      controlFloor,
      foregroundDirection,
    ),
    edge: clampForegroundForContrast(
      hexToOklch(base.edge),
      [base.page, base.surface, base.control],
      controlFloor,
      foregroundDirection,
    ),
    onGround: clampForegroundForContrast(
      hexToOklch(base.onGround),
      [base.ground, base.sidebar],
      textFloor,
      foregroundDirection,
    ),
    text: clampForegroundForContrast(hexToOklch(base.text), surfaces, textFloor, foregroundDirection),
    textSecondary: clampForegroundForContrast(hexToOklch(base.textSecondary), surfaces, textFloor, foregroundDirection),
  };
};

/** Generates a constrained Custom Realm theme that is guaranteed to pass WCAG 2.1 contrast clamping. */
export function shuffleCustomTheme(
  base: ClassicThemeName = "One",
  seed: number = Math.random(),
): Extract<RealmTheme, { _tag: "Custom" }> {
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
      angle: 135,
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
