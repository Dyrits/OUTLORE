import { describe, expect, it } from "vitest";
import { contrastOf } from "../../src/foundation/colorMix";
import type { ColorScheme } from "../../src/foundation/colorSchemeRules";
import { palettes } from "../../src/foundation/palettes";
import { themes } from "../../src/foundation/themeRules";

const schemes: ReadonlyArray<ColorScheme> = ["dark", "light"];

describe("checking the seven Classic themes for WCAG 2.1 readability", () => {
  for (const slug of themes) {
    for (const scheme of schemes) {
      it(`keeps primary and secondary text at least 4.5:1 on every surface of ${slug} (${scheme})`, () => {
        const palette = palettes[slug][scheme];
        const surfaces = [
          palette.page,
          palette.surface,
          palette.canvas,
          palette.bubble,
          palette.control,
          palette.sidebar,
        ];
        for (const surface of surfaces) {
          expect(contrastOf(palette.text, surface), `${slug}/${scheme} text on ${surface}`).toBeGreaterThanOrEqual(4.5);
          expect(
            contrastOf(palette.textSecondary, surface),
            `${slug}/${scheme} textSecondary on ${surface}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
        expect(
          contrastOf(palette.onGround, palette.ground),
          `${slug}/${scheme} onGround on ground`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastOf(palette.onGround, palette.sidebar),
          `${slug}/${scheme} onGround on sidebar`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastOf(palette.onAccent, palette.accent),
          `${slug}/${scheme} onAccent on accent`,
        ).toBeGreaterThanOrEqual(4.5);
      });

      it(`keeps state ink readable on its soft surface in ${slug} (${scheme})`, () => {
        const palette = palettes[slug][scheme];
        expect(contrastOf(palette.dangerText, palette.dangerSoft)).toBeGreaterThanOrEqual(4.5);
        expect(contrastOf(palette.successText, palette.successSoft)).toBeGreaterThanOrEqual(4.5);
        expect(contrastOf(palette.warningText, palette.warningSoft)).toBeGreaterThanOrEqual(4.5);
        expect(contrastOf(palette.underwayText, palette.underwaySoft)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
