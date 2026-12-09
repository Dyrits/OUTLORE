import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageBackdropOf } from "../../src/foundation/backdrop";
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

const Probe = () => createElement(Text, null, `edge:${useTheme().colors.edge}`);

describe("reading the theme kept on the device", () => {
  it("reads an older build's Custom theme as its base", () => {
    expect(storedThemeOf(JSON.stringify({ ...custom, base: "Flexoki" }), null)).toEqual({
      _tag: "Classic",
      name: "Flexoki",
    });
  });

  it("keeps a Classic choice in the same record, and lets a newer slug from an older build win", () => {
    const classic = { _tag: "Classic", name: "TokyoNight" } as const;
    expect(storedThemeOf(JSON.stringify(classic), "tokyo-night")).toEqual(classic);
    expect(storedThemeOf(JSON.stringify(custom), "one")).toEqual({ _tag: "Classic", name: "One" });
    expect(storedThemeOf(JSON.stringify(custom), "flexoki")).toEqual({ _tag: "Classic", name: "Flexoki" });
  });

  it("falls back to the Classic theme for a record that cannot be a theme", () => {
    const broken = ["not json", JSON.stringify({ _tag: "Custom" }), JSON.stringify({ ...custom, base: "Nope" })];
    for (const record of broken) expect(storedThemeOf(record, "flexoki")).toEqual({ _tag: "Classic", name: "Flexoki" });
  });
});

describe("following the system's accessibility settings", () => {
  const matchOnly = (query: string) => (asked: string) => ({ matches: asked === query });

  it("reads increased contrast from the platform's media queries", () => {
    expect(readWebAccessibility(matchOnly(accessibilityQueries.increasedContrast))).toEqual({
      increasedContrast: true,
    });
    expect(readWebAccessibility(matchOnly("(prefers-color-scheme: dark)"))).toEqual({ increasedContrast: false });
  });

  it("applies them in a ThemeProvider that is given no accessibility prop", () => {
    vi.stubGlobal("matchMedia", matchOnly(accessibilityQueries.increasedContrast));
    const classic = { _tag: "Classic", name: "Iskios" } as const;
    const markup = renderToStaticMarkup(
      createElement(ThemeProvider, { look: "Dark", realmTheme: classic }, createElement(Probe)),
    );
    const { colors } = deriveTokens(classic, "Dark", "dark", { increasedContrast: true });
    expect(colors.edge).not.toBe(deriveTokens(classic, "Dark", "dark").colors.edge);
    expect(markup).toContain(`edge:${colors.edge}<`);
  });
});

describe("painting the page behind the Islands layout", () => {
  const dark = deriveTokens({ _tag: "Classic", name: "One" }, "Dark", "dark");
  const cool = canvasOf("cool", dark.colors, "dark");

  it("layers the glow above the opaque canvas, and paints a flat canvas alone", () => {
    const flat = canvasOf("flat", dark.colors, "dark");
    expect(pageBackdropOf({ hasRail: true, islandBase: cool.base, islandGlow: cool.glow })).toBe(
      `${cool.glow}, ${cool.base}`,
    );
    expect(pageBackdropOf({ hasRail: true, islandBase: flat.base, islandGlow: flat.glow })).toBe(flat.base);
  });

  it("paints nothing in a narrow window or the flat layout", () => {
    expect(pageBackdropOf({ hasRail: false, islandBase: cool.base, islandGlow: cool.glow })).toBe("");
    expect(pageBackdropOf({ hasRail: true, islandBase: null, islandGlow: null })).toBe("");
  });

  it("starts the glow at the tint's peak share", () => {
    // The dark look's glow share is 0.09, the light look's 0.07, as the last two hex digits of the start color.
    expect(cool.glow).toBe(`radial-gradient(60% 50% at 70% 85%, ${dark.colors.glowCool}17, transparent 70%)`);
    const light = deriveTokens({ _tag: "Classic", name: "One" }, "Light", "light");
    expect(canvasOf("warm", light.colors, "light").glow).toBe(
      `radial-gradient(60% 50% at 70% 85%, ${light.colors.glowWarm}12, transparent 70%)`,
    );
  });
});

describe("painting the gap between islands", () => {
  it("draws the shaded canvas", () => {
    const theme = deriveTokens({ _tag: "Classic", name: "One" }, "Dark", "dark");
    const gap = gapBackgroundOf({ canvas: "cool", gap: 10, lift: 1 }, theme, 1);
    expect(gap.backgroundImage.endsWith(`linear-gradient(${gap.backgroundColor}, ${gap.backgroundColor})`)).toBe(true);
    expect(gap.backgroundImage).not.toContain("rgb(");
  });
});

describe("drawing chips in the message field", () => {
  it("takes its colors from the theme's live variables, so chips already typed recolor", () => {
    expect(chipPaint).toEqual({ ink: "var(--outlore-accentText)", surface: "var(--outlore-accentSoft)" });
  });
});
