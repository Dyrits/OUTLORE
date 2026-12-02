import { describe, expect, it } from "vitest";
import { contrastOf } from "../../src/foundation/colorMix";
import { palettes } from "../../src/foundation/palettes";
import { themes } from "../../src/foundation/themeRules";

describe.each(themes.flatMap((theme) => (["dark", "light"] as const).map((scheme) => [theme, scheme] as const)))(
  "the %s theme, %s look",
  (theme, scheme) => {
    const colors = palettes[theme][scheme];

    it("reads the text on the page, the sidebar, and the cards", () => {
      for (const ground of [colors.page, colors.sidebar, colors.surface, colors.bubble]) {
        expect(contrastOf(colors.text, ground)).toBeGreaterThanOrEqual(7);
      }
    });

    it("keeps primary, secondary, ground, and accent text at least 4.5:1 on every Classic surface", () => {
      for (const surface of [
        colors.page,
        colors.surface,
        colors.canvas,
        colors.bubble,
        colors.control,
        colors.sidebar,
      ]) {
        expect(contrastOf(colors.text, surface), `${theme}/${scheme} text on ${surface}`).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastOf(colors.textSecondary, surface),
          `${theme}/${scheme} textSecondary on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      expect(
        contrastOf(colors.onGround, colors.ground),
        `${theme}/${scheme} onGround on ground`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastOf(colors.onGround, colors.sidebar),
        `${theme}/${scheme} onGround on sidebar`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastOf(colors.onAccent, colors.accent),
        `${theme}/${scheme} onAccent on accent`,
      ).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps state ink readable on its soft surface", () => {
      expect(contrastOf(colors.dangerText, colors.dangerSoft)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(colors.successText, colors.successSoft)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(colors.warningText, colors.warningSoft)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(colors.underwayText, colors.underwaySoft)).toBeGreaterThanOrEqual(4.5);
    });

    // The quest emblem in a card's corner button is a graphic, which needs 3:1 against its button.
    it("reads the quest emblem on a card's corner button", () => {
      expect(contrastOf(colors.highlight, colors.cornerButton)).toBeGreaterThanOrEqual(3);
    });

    // Iskios's original colors stay unchanged; newer palettes meet the small-text threshold.
    it.runIf(theme !== "iskios")("reads the dimmer text and the accent on the page", () => {
      expect(contrastOf(colors.textMuted, colors.page)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(colors.accentText, colors.page)).toBeGreaterThanOrEqual(4.5);
    });

    it.runIf(theme !== "iskios")("reads messages and state labels on their tinted backgrounds", () => {
      expect(contrastOf(colors.accentText, colors.accentSoft)).toBeGreaterThanOrEqual(4.5);
      for (const background of [colors.bubbleUser, colors.accentSoft, colors.controlActive]) {
        expect(contrastOf(colors.text, background)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastOf(colors.violet, colors.violetSoft)).toBeGreaterThanOrEqual(4.5);
    });
  },
);

// What carries meaning stays colored in the black and white theme: the states' colors, whose indicators, rings, graphs,
// and dots are read by their hue. Every other color is a grey.
const meaningTokens = [
  "danger",
  "dangerSoft",
  "dangerText",
  "marker",
  "success",
  "successSoft",
  "successText",
  "underway",
  "underwaySoft",
  "underwayText",
  "violet",
  "violetSoft",
  "warning",
  "warningSoft",
  "warningText",
  "yellow",
  "yellowSoft",
] as const;

describe("the black and white theme", () => {
  const isGrey = (hex: string) => hex.slice(1, 3) === hex.slice(3, 5) && hex.slice(3, 5) === hex.slice(5, 7);

  it.each(["dark", "light"] as const)("has no hue in its %s look, outside the colors that carry meaning", (scheme) => {
    for (const [token, color] of Object.entries(palettes.mono[scheme])) {
      if (color.startsWith("#") && !(meaningTokens as ReadonlyArray<string>).includes(token)) {
        expect(isGrey(color), token).toBe(true);
      }
    }
  });

  it.each(["dark", "light"] as const)("keeps the colors that carry meaning colored in its %s look", (scheme) => {
    for (const token of meaningTokens) expect(isGrey(palettes.mono[scheme][token]), token).toBe(false);
  });

  it.each(["dark", "light"] as const)("gives each state its own hue in its %s look", (scheme) => {
    const { danger, success, underway, violet, warning } = palettes.mono[scheme];
    expect(new Set([danger, success, underway, violet, warning]).size).toBe(5);
  });
});
