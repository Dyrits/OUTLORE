import { describe, expect, it } from "vitest";
import { contrastOf, mixColors } from "../../src/foundation/colorMix";
import type { ColorScheme } from "../../src/foundation/colorSchemeRules";
import { canvasColorOf } from "../../src/foundation/islandsRules";
import { palettes } from "../../src/foundation/palettes";
import { keepReadable } from "../../src/foundation/readableTokens";
import { rowTintsOf } from "../../src/foundation/rowTints";

type Channels = readonly [number, number, number];

const channelsOf = (hex: string): Channels => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

const linearOf = (channel: number) => {
  const part = channel / 255;
  return part <= 0.039_28 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
};

const luminanceOf = ([red, green, blue]: Channels) =>
  0.2126 * linearOf(red) + 0.7152 * linearOf(green) + 0.0722 * linearOf(blue);

/** The contrast a tint, laid over its ground, makes with the ground. */
const stepOf = (tint: string, ground: string) => {
  const alpha = Number.parseInt(tint.slice(7), 16) / 255;
  const under = channelsOf(ground);
  const [red, green, blue] = channelsOf(tint);
  const mixed = (over: number, base: number) => over * alpha + base * (1 - alpha);
  const laid = luminanceOf([mixed(red, under[0]), mixed(green, under[1]), mixed(blue, under[2])]);
  const bare = luminanceOf(under);
  return (Math.max(laid, bare) + 0.05) / (Math.min(laid, bare) + 0.05);
};

describe("a sidebar row's fills", () => {
  it("stand apart from the window's ground and the sidebar's surface in every theme", () => {
    for (const [theme, looks] of Object.entries(palettes))
      for (const [look, colors] of Object.entries(looks)) {
        const tints = rowTintsOf(colors);
        for (const ground of [colors.canvas, colors.ground, colors.sidebar]) {
          const hover = stepOf(tints.hovered, ground);
          expect(hover, `${theme} ${look} hover on ${ground}`).toBeGreaterThan(1.08);
          expect(stepOf(tints.selected, ground), `${theme} ${look} chosen`).toBeGreaterThan(hover);
        }
      }
  });

  it("keep the chosen row's title readable on every ground, with and without Increased Contrast", () => {
    // The floors deriveTokens holds a theme's text and controls to.
    const settings = [
      { controlFloor: 3, isContrasted: false, textFloor: 4.5 },
      { controlFloor: 4.5, isContrasted: true, textFloor: 7 },
    ] as const;
    const looks: ReadonlyArray<ColorScheme> = ["dark", "light"];
    for (const [theme, byLook] of Object.entries(palettes))
      for (const look of looks)
        for (const { controlFloor, isContrasted, textFloor } of settings) {
          const { colors } = keepReadable(byLook[look], textFloor, controlFloor, isContrasted);
          const share = Number.parseInt(rowTintsOf(colors).selected.slice(7), 16) / 255;
          for (const ground of [colors.sidebar, colors.ground, colors.page, canvasColorOf(colors, look)]) {
            const fill = mixColors(ground, colors.text, share);
            expect(
              contrastOf(colors.text, fill),
              `${theme} ${look} at ${textFloor} on ${ground}`,
            ).toBeGreaterThanOrEqual(textFloor);
          }
        }
  });
});
