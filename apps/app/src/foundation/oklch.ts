import { contrastOf } from "./colorMix";

// Perceptual OKLCH color math, sRGB gamut halving, warm-hue mud avoidance, and WCAG 2.1 contrast clamping (CHG-0868).

/** A color in Björn Ottosson's OKLCH perceptual space. */
export type Oklch = {
  readonly chroma: number;
  readonly hue: number;
  readonly lightness: number;
};

/** A color in 0..1 sRGB channels. */
export type Rgb = {
  readonly blue: number;
  readonly green: number;
  readonly red: number;
};

const clampUnit = (value: number): number => Math.min(1, Math.max(0, value));
const normalizeHue = (hue: number): number => ((hue % 360) + 360) % 360;

/** Parses a `#rrggbb` hex string into 0..1 sRGB channels. */
export function hexToRgb(hex: string): Rgb {
  return {
    blue: Number.parseInt(hex.slice(5, 7), 16) / 255,
    green: Number.parseInt(hex.slice(3, 5), 16) / 255,
    red: Number.parseInt(hex.slice(1, 3), 16) / 255,
  };
}

/** Formats 0..1 sRGB channels as a `#rrggbb` hex string. */
export function rgbToHex(rgb: Rgb): string {
  const byte = (channel: number) =>
    Math.round(clampUnit(channel) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${byte(rgb.red)}${byte(rgb.green)}${byte(rgb.blue)}`;
}

const srgbToLinear = (channel: number): number =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const linearToSrgb = (channel: number): number =>
  channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;

/** Converts 0..1 sRGB channels to OKLCH. */
export function rgbToOklch(rgb: Rgb): Oklch {
  const red = srgbToLinear(rgb.red);
  const green = srgbToLinear(rgb.green);
  const blue = srgbToLinear(rgb.blue);

  const lmsL = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const lmsM = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const lmsS = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);

  const lightness = 0.2104542553 * lmsL + 0.793617785 * lmsM - 0.0040720468 * lmsS;
  const axisA = 1.9779984951 * lmsL - 2.428592205 * lmsM + 0.4505937099 * lmsS;
  const axisB = 0.0259040371 * lmsL + 0.7827717662 * lmsM - 0.808675766 * lmsS;

  const chroma = Math.hypot(axisA, axisB);
  const hue = chroma < 1e-6 ? 0 : normalizeHue((Math.atan2(axisB, axisA) * 180) / Math.PI);
  return { chroma, hue, lightness: clampUnit(lightness) };
}

/** Converts an OKLCH color directly to unclamped sRGB channels. */
export function oklchToRawRgb(color: Oklch): Rgb {
  const radians = (normalizeHue(color.hue) * Math.PI) / 180;
  const axisA = color.chroma * Math.cos(radians);
  const axisB = color.chroma * Math.sin(radians);

  const lmsL = (color.lightness + 0.3963377774 * axisA + 0.2158037573 * axisB) ** 3;
  const lmsM = (color.lightness - 0.1055613458 * axisA - 0.0638541728 * axisB) ** 3;
  const lmsS = (color.lightness - 0.0894841775 * axisA - 1.291485548 * axisB) ** 3;

  const red = 4.0767416621 * lmsL - 3.3077115913 * lmsM + 0.2309699292 * lmsS;
  const green = -1.2684380046 * lmsL + 2.6097574011 * lmsM - 0.3413193965 * lmsS;
  const blue = -0.0041960863 * lmsL - 0.7034186147 * lmsM + 1.707614701 * lmsS;

  return { blue: linearToSrgb(blue), green: linearToSrgb(green), red: linearToSrgb(red) };
}

/** Whether every channel of an unclamped RGB color lies inside the 0..1 sRGB gamut. */
export function isInSrgbGamut(rgb: Rgb): boolean {
  const epsilon = 1e-4;
  return (
    rgb.red >= -epsilon &&
    rgb.red <= 1 + epsilon &&
    rgb.green >= -epsilon &&
    rgb.green <= 1 + epsilon &&
    rgb.blue >= -epsilon &&
    rgb.blue <= 1 + epsilon
  );
}

/** Preserves lightness and hue while binary-searching chroma in 18 steps to stay inside the sRGB gamut. */
export function heldChroma(color: Oklch): Oklch {
  const lightness = clampUnit(color.lightness);
  const hue = normalizeHue(color.hue);
  const target = { chroma: Math.max(0, color.chroma), hue, lightness };
  if (isInSrgbGamut(oklchToRawRgb(target))) return target;
  let low = 0;
  let high = target.chroma;
  for (let step = 0; step < 18; step += 1) {
    const mid = (low + high) / 2;
    if (isInSrgbGamut(oklchToRawRgb({ chroma: mid, hue, lightness }))) low = mid;
    else high = mid;
  }
  return { chroma: low, hue, lightness };
}

/** Softens muddy warm hues (orange through olive, 50..125 degrees) when dark and saturated. */
export function avoidWarmMud(color: Oklch): Oklch {
  const hue = normalizeHue(color.hue);
  if (hue < 50 || hue > 125 || color.chroma < 0.03 || color.lightness >= 0.62) return color;
  // Dark yellows and olives turn muddy at high chroma, so scale chroma down toward a clean neutral.
  const depth = clampUnit((0.62 - color.lightness) / 0.45);
  return { ...color, chroma: color.chroma * (1 - 0.55 * depth) };
}

/** Parses a `#rrggbb` hex color into OKLCH. */
export function hexToOklch(hex: string): Oklch {
  return rgbToOklch(hexToRgb(hex));
}

/** Converts an OKLCH color to a gamut-safe `#rrggbb` hex string. */
export function oklchToHex(color: Oklch): string {
  return rgbToHex(oklchToRawRgb(heldChroma(color)));
}

type Direction = "dark" | "light";

/** The color at a clamp direction's far end, black or white, kept when no color verifies against the floor. */
export const endpointOf = (direction: Direction): string => (direction === "dark" ? "#000000" : "#ffffff");

/**
 * Bisects lightness toward the direction's bound until every other color reaches minRatio, shaping each candidate on the way; null when even the endpoint misses minRatio, so the floor is unattainable in this direction.
 */
const clampLightness = (
  color: Oklch,
  others: ReadonlyArray<string>,
  minRatio: number,
  direction: Direction,
  shape: (candidate: Oklch) => Oklch,
): string | null => {
  const reaches = (hex: string): boolean => others.every((other) => contrastOf(hex, other) >= minRatio);
  const passes = (candidate: Oklch): boolean => reaches(oklchToHex(candidate));
  if (passes(color)) return oklchToHex(color);
  const bound = direction === "dark" ? 0.04 : 0.99;
  const at = (lightness: number) => shape({ chroma: color.chroma, hue: color.hue, lightness });
  let low = color.lightness;
  let high = bound;
  for (let step = 0; step < 22; step += 1) {
    const mid = (low + high) / 2;
    if (passes(at(mid))) high = mid;
    else low = mid;
  }
  const settled = at(high);
  if (passes(settled)) return oklchToHex(settled);
  const neutral = { chroma: 0, hue: color.hue, lightness: bound };
  if (passes(neutral)) return oklchToHex(neutral);
  // The bound stops short of white and black, the endpoints past it; a floor they miss is unattainable in this direction and reported instead of an endpoint that was never verified.
  const endpoint = endpointOf(direction);
  return reaches(endpoint) ? endpoint : null;
};

/** Shifts a background color's OKLCH lightness toward dark or light until its contrast against every foreground reaches minRatio; null when the floor is unattainable in that direction. */
export const clampSurfaceForContrast = (
  surface: Oklch,
  foregrounds: ReadonlyArray<string>,
  minRatio: number,
  direction: Direction,
): string | null => clampLightness(surface, foregrounds, minRatio, direction, avoidWarmMud);

/** Shifts a foreground color's OKLCH lightness away from every background until its contrast reaches minRatio; null when the floor is unattainable in that direction. */
export const clampForegroundForContrast = (
  foreground: Oklch,
  backgrounds: ReadonlyArray<string>,
  minRatio: number,
  direction: Direction,
): string | null => clampLightness(foreground, backgrounds, minRatio, direction, (candidate) => candidate);
