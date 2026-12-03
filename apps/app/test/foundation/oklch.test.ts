import { describe, expect, it } from "vitest";
import { contrastOf } from "../../src/foundation/colorMix";
import {
  avoidWarmMud,
  clampForegroundForContrast,
  clampSurfaceForContrast,
  heldChroma,
  hexToOklch,
  isInSrgbGamut,
  oklchToHex,
  oklchToRawRgb,
} from "../../src/foundation/oklch";

describe("converting and clamping colors in OKLCH", () => {
  it("round-trips representative sRGB hex colors through OKLCH", () => {
    for (const sample of ["#000000", "#ffffff", "#4f86e8", "#e0a537", "#191724", "#fffcf0", "#205ea6"]) {
      const roundTripped = oklchToHex(hexToOklch(sample));
      expect(roundTripped).toBe(sample);
    }
  });

  it("halves out-of-gamut chroma into sRGB while preserving lightness and hue", () => {
    const clamped = heldChroma({ chroma: 0.45, hue: 145, lightness: 0.72 });
    expect(clamped.lightness).toBeCloseTo(0.72, 4);
    expect(clamped.hue).toBeCloseTo(145, 4);
    expect(isInSrgbGamut(oklchToRawRgb(clamped))).toBe(true);
  });

  it("softens dark saturated warm hues between 50 and 125 degrees to avoid mud", () => {
    const muddy = { chroma: 0.14, hue: 85, lightness: 0.28 };
    const softened = avoidWarmMud(muddy);
    expect(softened.chroma).toBeLessThan(muddy.chroma);
    const cool = { chroma: 0.14, hue: 240, lightness: 0.28 };
    expect(avoidWarmMud(cool).chroma).toBe(cool.chroma);
  });

  it("clamps a surface and foreground to meet WCAG 4.5:1", () => {
    // A null result falls back to the opposing color itself, whose contrast of 1 fails the expectation.
    const darkBg = clampSurfaceForContrast({ chroma: 0.12, hue: 210, lightness: 0.65 }, ["#e8edf4"], 4.5, "dark");
    expect(contrastOf(darkBg ?? "#e8edf4", "#e8edf4")).toBeGreaterThanOrEqual(4.5);

    const lightFg = clampForegroundForContrast({ chroma: 0.08, hue: 210, lightness: 0.4 }, ["#172230"], 4.5, "light");
    expect(contrastOf(lightFg ?? "#172230", "#172230")).toBeGreaterThanOrEqual(4.5);
  });

  it("goes on to white or black when the search's own bound stays under the floor", () => {
    const light = clampSurfaceForContrast({ chroma: 0, hue: 0, lightness: 0.9 }, ["#595959"], 7, "light");
    expect(light).toBe("#ffffff");
    const dark = clampSurfaceForContrast({ chroma: 0, hue: 0, lightness: 0.1 }, ["#959595"], 7, "dark");
    expect(dark).toBe("#000000");
  });

  it("reports as null a floor that even white or black cannot reach", () => {
    // #777777's best contrast is black's 4.69:1, so a floor of 7 is unattainable from either direction.
    const light = clampSurfaceForContrast({ chroma: 0, hue: 0, lightness: 0.9 }, ["#777777"], 7, "light");
    expect(light).toBeNull();
    const dark = clampSurfaceForContrast({ chroma: 0, hue: 0, lightness: 0.1 }, ["#777777"], 7, "dark");
    expect(dark).toBeNull();
    const foreground = clampForegroundForContrast({ chroma: 0, hue: 0, lightness: 0.9 }, ["#777777"], 7, "light");
    expect(foreground).toBeNull();
  });
});
