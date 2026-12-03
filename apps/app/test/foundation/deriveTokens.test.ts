import type { ClassicThemeName, RealmTheme } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { contrastOf } from "../../src/foundation/colorMix";
import { deriveTokens, shuffleCustomTheme } from "../../src/foundation/deriveTokens";
import { palettes } from "../../src/foundation/palettes";
import { themeSlugOf } from "../../src/foundation/themeRules";

const bases: ReadonlyArray<ClassicThemeName> = ["One", "Iskios", "Catppuccin", "Flexoki"];
const testHues = [0, 45, 75, 110, 160, 210, 275, 330];

describe("deriving Custom OKLCH Realm themes", () => {
  it("guarantees WCAG 4.5:1 text and 3:1 control borders across extreme hues, intensities, and looks", () => {
    for (const base of bases) {
      for (const look of ["Dark", "Light"] as const) {
        for (const hue of testHues) {
          for (const intensity of [0, 0.5, 1]) {
            const custom: RealmTheme = {
              _tag: "Custom",
              base,
              contrast: 0.5,
              gradient: {
                angle: 135,
                stops: [
                  { hue, lightness: look === "Dark" ? 0.55 : 0.45, position: 0 },
                  { hue: (hue + 60) % 360, lightness: look === "Dark" ? 0.6 : 0.4, position: 0.5 },
                  { hue: (hue + 140) % 360, lightness: look === "Dark" ? 0.5 : 0.5, position: 1 },
                ],
                type: "Linear",
              },
              hue,
              intensity,
              texture: 0.4,
            };
            const derived = deriveTokens(custom, look, "dark");
            const { colors, gradientStops } = derived;
            for (const surface of [
              colors.page,
              colors.surface,
              colors.canvas,
              colors.control,
              colors.bubble,
              colors.sidebar,
            ]) {
              expect(contrastOf(colors.text, surface)).toBeGreaterThanOrEqual(4.5);
              expect(contrastOf(colors.textSecondary, surface)).toBeGreaterThanOrEqual(4.5);
            }
            for (const stop of gradientStops) {
              expect(contrastOf(colors.text, stop)).toBeGreaterThanOrEqual(4.5);
              expect(contrastOf(colors.textSecondary, stop)).toBeGreaterThanOrEqual(4.5);
              expect(contrastOf(colors.onGround, stop)).toBeGreaterThanOrEqual(4.5);
            }
            expect(contrastOf(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
            expect(contrastOf(colors.edge, colors.surface)).toBeGreaterThanOrEqual(3.0);
            expect(contrastOf(colors.borderStrong, colors.page)).toBeGreaterThanOrEqual(3.0);
            expect(contrastOf(colors.highlight, colors.surface)).toBeGreaterThanOrEqual(3.0);
          }
        }
      }
    }
  });

  it("never tints state colors when customizing a Realm theme", () => {
    const base = palettes[themeSlugOf("One")].dark;
    const custom: RealmTheme = {
      _tag: "Custom",
      base: "One",
      contrast: 0.7,
      gradient: null,
      hue: 295,
      intensity: 1,
      texture: 0.2,
    };
    const derived = deriveTokens(custom, "Dark", "dark");
    expect(derived.colors.danger).toBe(base.danger);
    expect(derived.colors.dangerSoft).toBe(base.dangerSoft);
    expect(derived.colors.dangerText).toBe(base.dangerText);
    expect(derived.colors.success).toBe(base.success);
    expect(derived.colors.warning).toBe(base.warning);
    expect(derived.colors.underway).toBe(base.underway);
    expect(derived.colors.violet).toBe(base.violet);
    expect(derived.colors.yellow).toBe(base.yellow);
  });

  it("tightens contrast floors and disables texture under OS accessibility settings", () => {
    const custom = shuffleCustomTheme("Iskios", 0.42);
    const accessible = deriveTokens(custom, "Dark", "dark", { increasedContrast: true, reduceTransparency: true });
    expect(accessible.textureOpacity).toBe(0);
    expect(contrastOf(accessible.colors.text, accessible.colors.surface)).toBeGreaterThanOrEqual(7.0);
    expect(contrastOf(accessible.colors.edge, accessible.colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("produces deterministic shuffled themes from the caller's seed", () => {
    expect(shuffleCustomTheme("One", 0.25)).toEqual(shuffleCustomTheme("One", 0.25));
    expect(shuffleCustomTheme("One", 0.25)).not.toEqual(shuffleCustomTheme("One", 0.75));
  });

  it("formats Linear, Radial, and Angular gradients cleanly", () => {
    for (const type of ["Linear", "Radial", "Angular"] as const) {
      const derived = deriveTokens(
        {
          _tag: "Custom",
          base: "One",
          contrast: 0.5,
          gradient: {
            angle: 90,
            stops: [
              { hue: 200, position: 0 },
              { hue: 250, position: 1 },
            ],
            type,
          },
          hue: 200,
          intensity: 0.6,
          texture: 0,
        },
        "Dark",
        "dark",
      );
      expect(derived.gradientCss).not.toBeNull();
      expect(derived.gradientStops).toHaveLength(2);
    }
  });

  it("turns an Angular gradient from the editor's default angle when none is saved, and keeps a saved zero", () => {
    const stops = [
      { hue: 200, position: 0 },
      { hue: 250, position: 1 },
    ];
    const angularOf = (angle: { readonly angle?: number }) =>
      deriveTokens(
        { ...shuffleCustomTheme("One", 0.25), gradient: { ...angle, stops, type: "Angular" } },
        "Dark",
        "dark",
      ).gradientCss;
    expect(angularOf({})).toContain("conic-gradient(from 135deg");
    expect(angularOf({ angle: 0 })).toContain("conic-gradient(from 0deg");
  });
});
