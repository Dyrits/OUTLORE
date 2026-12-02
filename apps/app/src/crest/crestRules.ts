import type { RealmCrest } from "@outlore/contracts";
import { luminanceOf } from "../foundation/colorMix";
import { emblemPaths } from "../foundation/emblems";
import { avoidWarmMud, clampForegroundForContrast, oklchToHex } from "../foundation/oklch";

// Pure crest derivation, shuffling, and WCAG-verified shield color math (CHG-0866).

const emblemNames: ReadonlyArray<string> = Object.keys(emblemPaths);

const normalizeHue = (hue: number): number => ((Math.round(hue) % 360) + 360) % 360;

const hashText = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

/** The SVG path for a Realm's shield plate on a 24 by 24 viewBox. */
export const shieldPath = "M12 2l8 3.2v6.3c0 5.1-3.4 8.6-8 10.5-4.6-1.9-8-5.4-8-10.5V5.2z";

/** The fill, foreground emblem ink, and border stroke colors derived from a Crest's hue. */
export type CrestColors = {
  readonly fill: string;
  readonly ink: string;
  readonly stroke: string;
};

/** Derives a deterministic default Crest (emblem and hue) from a Realm's identifier. */
export function crestOf(id: string): RealmCrest {
  const hash = hashText(id);
  const emblemIndex = hash % emblemNames.length;
  const hueHash = Math.imul(hash ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return {
    emblem: emblemNames[emblemIndex] ?? "compass",
    hue: hueHash % 360,
  };
}

/** Generates a fresh Crest emblem and hue, optionally seeded for deterministic results. */
export function shuffleCrest(seed: number = Math.random()): RealmCrest {
  const hueFraction = Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1;
  const emblemFraction = Math.abs(Math.sin(seed * 93.9898 + 19.191) * 43758.5453) % 1;
  const emblemIndex = Math.floor(emblemFraction * emblemNames.length) % emblemNames.length;
  return {
    emblem: emblemNames[emblemIndex] ?? "compass",
    hue: Math.floor(hueFraction * 360) % 360,
  };
}

/** Computes a shield fill, rim stroke, and WCAG 2.1 contrast-clamped emblem ink from a hue. */
export function crestColorsOf(hue: number): CrestColors {
  const cleanHue = normalizeHue(hue);
  const fill = oklchToHex(avoidWarmMud({ chroma: 0.13, hue: cleanHue, lightness: 0.46 }));
  const stroke = oklchToHex(avoidWarmMud({ chroma: 0.11, hue: cleanHue, lightness: 0.34 }));
  // The WCAG equal-contrast midpoint between black and white is ~0.179 luminance, so picking the farther pole guarantees >= 4.5:1.
  const direction = luminanceOf(fill) > 0.179 ? "dark" : "light";
  const inkStart =
    direction === "dark"
      ? { chroma: 0.02, hue: cleanHue, lightness: 0.16 }
      : { chroma: 0.015, hue: cleanHue, lightness: 0.96 };
  const ink = clampForegroundForContrast(inkStart, [fill], 4.5, direction);
  return { fill, ink, stroke };
}
