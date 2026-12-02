import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { backdropImageOf, pageBackdropOf } from "../../src/foundation/backdrop";
import { deriveTokens } from "../../src/foundation/deriveTokens";
import { canvasOf, gapBackgroundOf } from "../../src/foundation/islandsRules";
import { accessibilityQueries, readWebAccessibility } from "../../src/foundation/systemAccessibility";
import { ThemeProvider, useTheme } from "../../src/foundation/themeContext";
import { storedThemeOf } from "../../src/foundation/themeRules";
import { chipPaint } from "../../src/ui/chipEditorDom";

const custom = {
  _tag: "Custom",
  base: "One",
  contrast: 0.5,
  gradient: {
    angle: 135,
    stops: [
      { hue: 20, position: 0 },
      { hue: 200, position: 1 },
    ],
    type: "Linear",
  },
  hue: 20,
  intensity: 0.5,
  texture: 1,
} as const;

afterEach(() => vi.unstubAllGlobals());

const Probe = () => createElement(Text, null, `texture:${useTheme().textureOpacity}`);

describe("reading the theme kept on the device", () => {
  it("keeps a whole Custom theme", () => {
    expect(storedThemeOf(JSON.stringify(custom), null)).toEqual(custom);
  });

  it("keeps a Classic choice in the same record, and lets a newer slug from an older build win", () => {
    const classic = { _tag: "Classic", name: "TokyoNight" } as const;
    expect(storedThemeOf(JSON.stringify(classic), "tokyo-night")).toEqual(classic);
    expect(storedThemeOf(JSON.stringify(custom), "one")).toEqual(custom);
    expect(storedThemeOf(JSON.stringify(custom), "flexoki")).toEqual({ _tag: "Classic", name: "Flexoki" });
  });

  it("falls back to the Classic theme for a record that cannot be a theme", () => {
    const { gradient: _gradient, ...withoutGradient } = custom;
    const broken = ["not json", JSON.stringify(withoutGradient), JSON.stringify({ ...custom, base: "Nope" })];
    for (const record of broken) expect(storedThemeOf(record, "flexoki")).toEqual({ _tag: "Classic", name: "Flexoki" });
  });
});

describe("following the system's accessibility settings", () => {
  const matchOnly = (query: string) => (asked: string) => ({ matches: asked === query });

  it("reads increased contrast and reduced transparency from the platform's media queries", () => {
    expect(readWebAccessibility(matchOnly(accessibilityQueries.increasedContrast))).toEqual({
      increasedContrast: true,
      reduceTransparency: false,
    });
    expect(readWebAccessibility(matchOnly(accessibilityQueries.reduceTransparency))).toEqual({
      increasedContrast: false,
      reduceTransparency: true,
    });
  });

  it("applies them in a ThemeProvider that is given no accessibility prop", () => {
    vi.stubGlobal("matchMedia", matchOnly(accessibilityQueries.reduceTransparency));
    const markup = renderToStaticMarkup(
      createElement(ThemeProvider, { look: "Dark", realmTheme: custom }, createElement(Probe)),
    );
    expect(markup).toContain("texture:0<");
  });
});

const grainOf = (image: string | null) => decodeURIComponent(image?.slice(0, image.indexOf('")')) ?? "");

describe("painting a Custom theme's backdrop", () => {
  it("paints nothing for a Classic theme", () => {
    expect(backdropImageOf(deriveTokens({ _tag: "Classic", name: "One" }, "Dark", "dark"))).toBe(null);
  });

  it("paints the gradient with a grain over it that only darkens a dark theme and lightens a light one", () => {
    const dark = deriveTokens(custom, "Dark", "dark");
    expect(backdropImageOf(dark)).toContain(dark.gradientCss);
    expect(backdropImageOf(dark)).toMatch(/^url\("data:image\/svg\+xml,/);
    expect(grainOf(backdropImageOf(dark))).toContain("flood-color='#000'");
    const light = deriveTokens(custom, "Light", "light");
    expect(grainOf(backdropImageOf(light))).toContain("flood-color='#fff'");
  });

  it("paints the gradient alone without texture, and the grain alone without a gradient", () => {
    const plain = deriveTokens({ ...custom, texture: 0 }, "Dark", "dark");
    expect(backdropImageOf(plain)).toBe(plain.gradientCss);
    expect(backdropImageOf(deriveTokens({ ...custom, gradient: null }, "Dark", "dark"))).toMatch(/^url\(/);
  });

  it("layers the translucent Islands glow above the Custom backdrop and keeps the opaque canvas fallback beneath", () => {
    const dark = deriveTokens(custom, "Dark", "dark");
    const backdrop = backdropImageOf(dark);
    const cool = canvasOf("cool", dark.colors, "dark");
    const flat = canvasOf("flat", dark.colors, "dark");
    const wide = pageBackdropOf({ backdrop, hasRail: true, islandBase: cool.base, islandGlow: cool.glow });
    expect(cool.glow).not.toBeNull();
    expect(wide.startsWith(cool.glow ?? "")).toBe(true);
    expect(wide.indexOf(backdrop ?? "")).toBeGreaterThan((cool.glow ?? "").length);
    expect(wide.endsWith(cool.base)).toBe(true);
    expect(pageBackdropOf({ backdrop, hasRail: true, islandBase: flat.base, islandGlow: flat.glow })).toBe(
      `${backdrop}, ${flat.base}`,
    );
    expect(pageBackdropOf({ backdrop, hasRail: false, islandBase: cool.base, islandGlow: cool.glow })).toBe(backdrop);
  });

  it("starts the glow at the tint's peak share, so the Custom backdrop shows through the glow's center", () => {
    const dark = deriveTokens(custom, "Dark", "dark");
    const cool = canvasOf("cool", dark.colors, "dark");
    // The dark look's glow share is 0.09, the light look's 0.07, as the last two hex digits of the start color.
    expect(cool.glow).toBe(`radial-gradient(60% 50% at 70% 85%, ${dark.colors.glowCool}17, transparent 70%)`);
    const light = deriveTokens(custom, "Light", "light");
    expect(canvasOf("warm", light.colors, "light").glow).toBe(
      `radial-gradient(60% 50% at 70% 85%, ${light.colors.glowWarm}12, transparent 70%)`,
    );
  });
});

describe("painting the gap between islands", () => {
  const settings = { canvas: "cool", gap: 10, lift: 1 } as const;

  it("shows the page's Custom backdrop under the islands' shadows", () => {
    const theme = deriveTokens(custom, "Dark", "dark");
    const cool = canvasOf("cool", theme.colors, "dark");
    const page = pageBackdropOf({
      backdrop: backdropImageOf(theme),
      hasRail: true,
      islandBase: cool.base,
      islandGlow: cool.glow,
    });
    const { backgroundImage } = gapBackgroundOf(settings, theme, 2);
    expect(backgroundImage).toMatch(/^linear-gradient\(rgb\(0 0 0 \/ 0\.\d+\), rgb\(0 0 0 \/ 0\.\d+\)\), /);
    expect(backgroundImage.endsWith(`, ${page}`)).toBe(true);
  });

  it("draws the shaded canvas alone where the theme has no backdrop", () => {
    const theme = deriveTokens({ _tag: "Classic", name: "One" }, "Dark", "dark");
    const gap = gapBackgroundOf(settings, theme, 1);
    expect(gap.backgroundImage.endsWith(`linear-gradient(${gap.backgroundColor}, ${gap.backgroundColor})`)).toBe(true);
    expect(gap.backgroundImage).not.toContain("rgb(");
  });
});

describe("drawing chips in the message field", () => {
  it("takes its colors from the theme's live variables, so chips already typed recolor", () => {
    expect(chipPaint).toEqual({ ink: "var(--outlore-accentText)", surface: "var(--outlore-accentSoft)" });
  });
});
