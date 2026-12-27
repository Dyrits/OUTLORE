import type { RealmLook } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { deriveTokens } from "../../src/foundation/deriveTokens";
import { makeThemedStyles, ThemeProvider } from "../../src/foundation/themeContext";
import { themeGallery } from "../../src/foundation/themeGallery";
import { outlineOf, roundOf } from "../../src/foundation/themeStyle";

// The corner radii, outline width and typefaces the classic themes share: the radii of the 2026-12-25 redesign
// (CHG-1064). Outlore differs in its typeface alone (CHG-1065).
const sharedByThemes = {
  fonts: {
    mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
  isCompact: false,
  outlineWidth: 1,
  radii: { lg: 10, md: 8, pill: 999, sm: 6, xl: 14 },
  textScale: 1,
};

const looks: ReadonlyArray<RealmLook> = ["Dark", "Light"];

const useProbeStyles = makeThemedStyles((_colors, style) => ({
  probe: { borderRadius: style.radii.xl, borderWidth: style.outlineWidth },
}));

const Probe = () => {
  const { probe } = useProbeStyles();
  return createElement(Text, null, `${probe.borderRadius}/${probe.borderWidth}`);
};

describe("a theme's style", () => {
  it("is the same in every theme and Look, but for Outlore's typeface", () => {
    const sans = `"Schibsted Grotesk", ${sharedByThemes.fonts.sans}`;
    const styles = { ...sharedByThemes, fonts: { ...sharedByThemes.fonts, sans } };
    for (const { name } of themeGallery)
      for (const look of looks)
        for (const increasedContrast of [false, true])
          expect(deriveTokens({ _tag: "Classic", name }, look, "dark", { increasedContrast }).style).toEqual(
            name === "Outlore" ? styles : sharedByThemes,
          );
  });

  it("reaches the styles a component builds", () => {
    const markup = renderToStaticMarkup(
      createElement(ThemeProvider, { realmTheme: { _tag: "Classic", name: "One" } }, createElement(Probe)),
    );
    expect(markup).toContain("14/1");
  });

  it("draws an outline in the theme's edge color and rounds a box at the medium radius", () => {
    const { colors, style } = deriveTokens({ _tag: "Classic", name: "One" }, "Dark", "dark");
    expect(outlineOf(colors, style.outlineWidth)).toEqual({ borderColor: colors.edge, borderWidth: 1 });
    expect(roundOf(style.radii)).toEqual({ borderRadius: 8 });
  });
});
