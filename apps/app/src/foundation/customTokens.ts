import { luminanceOf } from "./colorMix";
import type { ColorScheme } from "./colorSchemeRules";
import {
  avoidWarmMud,
  clampForegroundForContrast,
  clampSurfaceForContrast,
  endpointOf,
  hexToOklch,
  type Oklch,
  oklchToHex,
} from "./oklch";
import type { Palette } from "./palettes";

// The Custom theme's palette: the base Classic palette tinted toward one OKLCH hue, its inks held at the floors (CHG-0868, ADR 0031).

/** The Custom settings that tint a palette, after the accessibility floors have raised them. */
export type Tint = {
  readonly contrast: number;
  readonly hue: number;
  readonly intensity: number;
  readonly scheme: ColorScheme;
};

/** The floors each tinted ink is held to. */
export type Floors = {
  readonly control: number;
  readonly text: number;
};

const tintOf = (baseHex: string, tint: Tint, chromaScale: number): Oklch => {
  const base = hexToOklch(baseHex);
  const targetChroma = Math.min(0.11, tint.intensity * chromaScale);
  const contrastShift = (tint.contrast - 0.5) * (tint.scheme === "dark" ? -0.07 : 0.06);
  return avoidWarmMud({
    chroma: base.chroma * (1 - tint.intensity * 0.7) + targetChroma,
    hue: tint.hue,
    lightness: Math.min(0.99, Math.max(0.05, base.lightness + contrastShift)),
  });
};

type Surface =
  | "bubble"
  | "bubbleUser"
  | "canvas"
  | "control"
  | "controlActive"
  | "controlHover"
  | "ground"
  | "page"
  | "sidebar"
  | "surface"
  | "terminal";

// Each surface's share of the tint, and whether the ground's own ink reads on it rather than the page's text.
const surfaceTints = {
  bubble: { chromaScale: 0.07, isGround: false },
  bubbleUser: { chromaScale: 0.11, isGround: false },
  canvas: { chromaScale: 0.075, isGround: false },
  control: { chromaScale: 0.08, isGround: false },
  controlActive: { chromaScale: 0.09, isGround: false },
  controlHover: { chromaScale: 0.085, isGround: false },
  ground: { chromaScale: 0.09, isGround: true },
  page: { chromaScale: 0.08, isGround: false },
  sidebar: { chromaScale: 0.095, isGround: true },
  surface: { chromaScale: 0.085, isGround: false },
  terminal: { chromaScale: 0.1, isGround: false },
} as const satisfies Record<Surface, { readonly chromaScale: number; readonly isGround: boolean }>;

const surfacesOf = (base: Palette, tint: Tint, floors: Floors): Record<Surface, string> => {
  const textGuards = [base.text, base.textSecondary];
  const groundGuards = [base.text, base.onGround];
  const tinted = (surface: Surface) => {
    const { chromaScale, isGround } = surfaceTints[surface];
    const color = tintOf(base[surface], tint, chromaScale);
    // A floor no color reaches keeps the direction's endpoint, the farthest color there is, and the readability pass reports the pair it cannot verify.
    return (
      clampSurfaceForContrast(color, isGround ? groundGuards : textGuards, floors.text, tint.scheme) ??
      endpointOf(tint.scheme)
    );
  };
  return {
    bubble: tinted("bubble"),
    bubbleUser: tinted("bubbleUser"),
    canvas: tinted("canvas"),
    control: tinted("control"),
    controlActive: tinted("controlActive"),
    controlHover: tinted("controlHover"),
    ground: tinted("ground"),
    page: tinted("page"),
    sidebar: tinted("sidebar"),
    surface: tinted("surface"),
    terminal: tinted("terminal"),
  };
};

/** Tints a base palette toward the Custom hue, keeping text, icons and control borders at their floors. */
export const customPaletteOf = (base: Palette, tint: Tint, floors: Floors): Palette => {
  const { scheme } = tint;
  const away: ColorScheme = scheme === "dark" ? "light" : "dark";
  const surfaces = surfacesOf(base, tint, floors);
  const { canvas, control, ground, page, sidebar, surface } = surfaces;
  const primarySurfaces = [page, surface, canvas, control, surfaces.bubble, surfaces.bubbleUser];
  const inkOf = (hex: string, on: ReadonlyArray<string>) =>
    clampForegroundForContrast(hexToOklch(hex), on, floors.text, away) ?? endpointOf(away);
  const text = inkOf(base.text, [...primarySurfaces, sidebar, ground]);
  const textSecondary = inkOf(base.textSecondary, [...primarySurfaces, sidebar]);
  const onGround = inkOf(base.onGround, [ground, sidebar]);

  const accentDirection: ColorScheme = luminanceOf(base.onAccent) > 0.5 ? "dark" : "light";
  const accentCandidate = avoidWarmMud({
    chroma: Math.max(0.09, Math.min(0.18, 0.08 + tint.intensity * 0.1)),
    hue: tint.hue,
    lightness: scheme === "dark" ? 0.56 : 0.44,
  });
  const accent =
    clampSurfaceForContrast(accentCandidate, [base.onAccent], floors.text, accentDirection) ??
    endpointOf(accentDirection);
  const accentSoftCandidate = avoidWarmMud({
    chroma: Math.min(0.07, 0.02 + tint.intensity * 0.05),
    hue: tint.hue,
    lightness: scheme === "dark" ? 0.24 : 0.91,
  });
  const accentSoft = clampSurfaceForContrast(accentSoftCandidate, [text], floors.text, scheme) ?? endpointOf(scheme);
  const accentTextCandidate = avoidWarmMud({
    chroma: Math.min(0.16, 0.07 + tint.intensity * 0.09),
    hue: tint.hue,
    lightness: scheme === "dark" ? 0.78 : 0.36,
  });
  const accentText =
    clampForegroundForContrast(accentTextCandidate, [page, surface, accentSoft], floors.text, away) ?? endpointOf(away);

  const graphicOf = (color: Oklch, on: ReadonlyArray<string>) =>
    clampForegroundForContrast(color, on, floors.control, away) ?? endpointOf(away);
  // The hairline border is decorative, so it takes the tint with no floor (acceptance 12, CHG-0877).
  const border = oklchToHex(tintOf(base.border, tint, 0.06));

  // State colors (danger, success, warning, underway, violet, yellow, marker) stay untinted from the base palette.
  return {
    ...base,
    ...surfaces,
    accent,
    accentSoft,
    accentText,
    border,
    borderStrong: graphicOf(tintOf(base.borderStrong, tint, 0.07), [page, surface]),
    cornerButton: surfaces.controlActive,
    edge: graphicOf(tintOf(base.edge, tint, 0.07), [page, surface, control]),
    frame: surface,
    glowCool: accent,
    highlight: graphicOf(hexToOklch(base.highlight), [page, surface, sidebar]),
    onGround,
    text,
    textSecondary,
  };
};
