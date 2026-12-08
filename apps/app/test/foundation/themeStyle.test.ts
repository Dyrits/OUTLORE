import type { ClassicThemeName, RealmLook } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { deriveTokens } from "../../src/foundation/deriveTokens";
import { makeThemedStyles, ThemeProvider } from "../../src/foundation/themeContext";
import { outlineOf, roundOf } from "../../src/foundation/themeStyle";

// The corner radii, outline width and typefaces the app drew with before the theme held them (task 44).
const drawnSoFar = {
  fonts: {
    mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
  outlineWidth: 1,
  radii: { lg: 8, md: 6, pill: 999, sm: 4, xl: 12 },
};

const names: ReadonlyArray<ClassicThemeName> = [
  "One",
  "Iskios",
  "BlackAndWhite",
  "Catppuccin",
  "RosePine",
  "Flexoki",
  "TokyoNight",
];
const looks: ReadonlyArray<RealmLook> = ["Dark", "Light"];

const useProbeStyles = makeThemedStyles((_colors, style) => ({
  probe: { borderRadius: style.radii.xl, borderWidth: style.outlineWidth },
}));

const Probe = () => {
  const { probe } = useProbeStyles();
  return createElement(Text, null, `${probe.borderRadius}/${probe.borderWidth}`);
};

describe("a theme's style", () => {
  it("is the same in every theme and Look as the app has always drawn", () => {
    for (const name of names)
      for (const look of looks)
        for (const increasedContrast of [false, true])
          expect(deriveTokens({ _tag: "Classic", name }, look, "dark", { increasedContrast }).style).toEqual(
            drawnSoFar,
          );
  });

  it("reaches the styles a component builds", () => {
    const markup = renderToStaticMarkup(
      createElement(ThemeProvider, { realmTheme: { _tag: "Classic", name: "One" } }, createElement(Probe)),
    );
    expect(markup).toContain("12/1");
  });

  it("draws an outline in the theme's edge color and rounds a box at the medium radius", () => {
    const { colors, style } = deriveTokens({ _tag: "Classic", name: "One" }, "Dark", "dark");
    expect(outlineOf(colors, style.outlineWidth)).toEqual({ borderColor: colors.edge, borderWidth: 1 });
    expect(roundOf(style.radii)).toEqual({ borderRadius: 6 });
  });
});
